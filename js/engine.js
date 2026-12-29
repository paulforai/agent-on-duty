// 규칙 계산만 하는 파일. 화면, 시계, 소리를 건드리지 않는다.
// 모든 함수는 받은 state를 고치지 않고 새 state를 돌려준다.
(function (root) {
  "use strict";

  // ── 게임 준비 ────────────────────────────────────────────

  // options: servers 꽂은 MCP 서버 id 목록
  //   검증용: banned 금지할 명령 목록, unlimitedTokens 토큰 무제한, ignoreTrust Trust 0이어도 계속,
  //   noMercy 봐주기 끄기, noRateLimit 호출 한도 끄기
  function createGame(config, stages, stageId, options) {
    var index = stages.findIndex(function (s) { return s.id === stageId; });
    if (index < 0) throw new Error("없는 스테이지: " + stageId);
    var unlocked = {};
    stages.slice(0, index + 1).forEach(function (s) {
      s.unlock.forEach(function (name) { unlocked[name] = true; });
    });
    var stage = stages[index];
    var servers = (options && options.servers) || [];
    var tools = (stage.tools || []).filter(function (t) { return !t.server || servers.indexOf(t.server) >= 0; });
    return { config: config, stage: stage, unlocked: unlocked, servers: servers, tools: tools, options: options || {} };
  }

  function start(game) {
    var c = game.config;
    var state = {
      blocks: [makeBlock("SYSTEM", c.blockSize.SYSTEM, [])].concat(game.servers.map(function (id) {
        return makeBlock("MCP", c.blockSize.MCP, ["mcp:" + id]);
      })),
      cached: 0,           // 직전 명령이 읽은 앞쪽 블록의 수 (Prompt Caching)
      now: 0,              // 스테이지에서 흐른 시간(초). 화면 쪽 시계가 elapse로 알려준다
      servers: {},         // MCP 서버별 호출 기록. { calls: 부른 시각들, until: 이때까지 막힘, wait: 대기 시간 }
      tokensLeft: game.options.unlimitedTokens ? Infinity : game.stage.par * c.tokenBudgetFactor,
      spent: 0,
      trust: c.startTrust,
      temp: c.startTemp,
      orderIndex: 0,
      active: false,       // 현재 주문이 컨텍스트에 들어와 있는가
      thought: false,      // 이 주문에서 Think를 썼는가
      results: [],         // 끝난 주문의 기록
      log: [],             // 실행한 명령의 기록. 조언을 고를 때 쓴다
      mercyUsed: false,    // 봐주기를 썼는가
      status: "playing",   // playing | clear | fail
      failReason: null
    };
    return settle(game, activate(game, state));
  }

  // ── 상태 읽기 ────────────────────────────────────────────

  function makeBlock(kind, size, keys) { return { kind: kind, size: size, keys: keys }; }

  function usedOf(blocks) {
    return blocks.reduce(function (sum, b) { return sum + b.size; }, 0);
  }
  function used(state) { return usedOf(state.blocks); }

  function keysIn(blocks) {
    return blocks.reduce(function (all, b) { return all.concat(b.keys); }, []);
  }

  function currentOrder(game, state) {
    return state.active ? game.stage.orders[state.orderIndex] : null;
  }

  // 항상 맨 앞에 남는 블록
  function isFixed(block) { return block.kind === "SYSTEM" || block.kind === "MCP"; }

  // 이 주문의 재료인가. 여러 단계 주문에서는 중간 결과도 재료다.
  function isRelevant(block, order) {
    var needs = ((order && order.needs) || []).concat(((order && order.calls) || []).map(function (c) { return c.key; }));
    return block.keys.some(function (k) { return needs.indexOf(k) >= 0; });
  }

  function noise(state, order) {
    return usedOf(state.blocks.filter(function (b) {
      return !isFixed(b) && b.kind !== "ORDER" && !isRelevant(b, order);
    }));
  }

  function copy(state, changes) { return Object.assign({}, state, changes); }

  function commandOf(game, id) {
    return game.config.commands.find(function (c) { return c.id === id; });
  }

  // ── 명령의 결과 미리 계산 ─────────────────────────────────

  function docsToAdd(game, state, order, k) {
    var have = keysIn(state.blocks);
    return (order.results || []).slice(0, k)
      .filter(function (r) { return have.indexOf(r[0]) < 0; })
      .map(function (r) { return makeBlock("DOC", game.config.blockSize.DOC, [r[0]]); });
  }

  // SUMMARY가 물려받는 key: doc:, tool:, talk: 중 가장 최근 것부터
  function summaryKeys(game, state) {
    var recent = [];
    keysIn(state.blocks).reverse().forEach(function (k) {
      if (/^(doc|tool|talk):/.test(k) && recent.indexOf(k) < 0) recent.push(k);
    });
    return recent.slice(0, game.config.compactKeepKeys).reverse();
  }

  function blocksAfterCleanup(game, state, id) {
    var kept = state.blocks.filter(isFixed);
    if (id === "compact") {
      kept.push(makeBlock("SUMMARY", game.config.blockSize.SUMMARY, summaryKeys(game, state)));
    }
    return kept.concat(state.blocks.filter(function (b) { return b.kind === "ORDER"; }));
  }

  // 컨텍스트를 한 번 읽는 비용. 직전 명령 때와 똑같은 앞쪽은 할인한다(Prompt Caching).
  function readCost(game, state) {
    if (!game.stage.caching) return used(state);
    var front = usedOf(state.blocks.slice(0, state.cached));
    return Math.ceil(Number((front * game.config.cacheRate).toFixed(9))) + used(state) - front;
  }

  // 도구 요청서에 채울 수 있는 값들
  function choicesOf(order, tool) {
    return (order && order.choices && order.choices[tool.id]) || tool.choices;
  }

  function hasKeys(state, keys) {
    var have = keysIn(state.blocks);
    return (keys || []).every(function (k) { return have.indexOf(k) >= 0; });
  }

  function serverOf(state, id) { return state.servers[id] || { calls: [], until: 0, wait: 0 }; }

  // 지금 이 서버를 부르면 호출 한도에 걸리는가
  function isLimited(game, state, id) {
    if (!id || game.options.noRateLimit) return false;
    var limit = game.config.rateLimit;
    var server = serverOf(state, id);
    var recent = server.calls.filter(function (t) { return t > state.now - limit.window; });
    return state.now < server.until || recent.length + 1 >= limit.calls;
  }

  // 한도에 걸렸을 때의 기록. 기다리는 중에 또 부르면 대기 시간이 늘어난다(Backoff).
  function punish(game, state, id) {
    var limit = game.config.rateLimit;
    var server = serverOf(state, id);
    var wait = state.now < server.until ? server.wait * limit.factor : limit.wait;
    var servers = Object.assign({}, state.servers);
    servers[id] = { calls: [], until: state.now + wait, wait: wait };
    return copy(state, { servers: servers });
  }

  function agentCost(game, call) {
    var a = game.config.subagent;
    return a.base + (call.size || game.config.blockSize.RESULT) + a.summary;
  }

  // 명령을 지금 실행하면 어떻게 되는지 계산한다. 실행하지는 않는다.
  // 돌려주는 값: { ok, reason, cost, time, blocks(명령 직후의 블록), saved(Prompt Caching으로 아낀 토큰),
  //   invalid(Tool Call이 틀린 이유: "value" 값이 틀림, "early" 앞 결과가 없음), failed(실패한 Subagent의 일) }
  function preview(game, state, action) {
    var id = action.type;
    var size = game.config.blockSize;
    var order = currentOrder(game, state);
    var command = commandOf(game, id);
    var info = { ok: false, reason: null, cost: 0, time: command ? command.time : 0, blocks: state.blocks, saved: 0, invalid: null, failed: [] };

    function refuse(reason) { info.reason = reason; return info; }

    if (state.status !== "playing") return refuse("NOT PLAYING");
    if (!game.unlocked[id] || (game.options.banned || []).indexOf(id) >= 0) return refuse("LOCKED");

    if (id === "temperature") {
      if (game.config.temps.indexOf(action.value) < 0) return refuse("LOCKED");
      info.ok = true;
      return info;
    }
    if (!command) return refuse("LOCKED");

    if (!command.free) {
      info.saved = used(state) - readCost(game, state);
      info.cost = readCost(game, state) + command.extra + (id === "generate" && order ? order.out : 0);
    }

    if (id === "compact" || id === "clear") {
      info.blocks = blocksAfterCleanup(game, state, id);
      if (usedOf(info.blocks) >= used(state)) return refuse("NOTHING TO REDUCE");
    } else {
      if (!order) return refuse("NO ACTIVE ORDER");
      var added;
      if (id === "generate") {
        added = [makeBlock("OUTPUT", order.out, order.gives || [])];
      } else if (id === "ask") {
        added = [makeBlock("OUTPUT", size.ASK_OUTPUT, order.gives || [])];
      } else if (id === "think") {
        if (state.thought) return refuse("ALREADY USED");
        added = [makeBlock("THINK", size.THINK, ["think"])];
      } else if (id === "fewshot") {
        var example = (game.stage.examples || []).find(function (e) { return e.key === action.key; });
        if (!example) return refuse("NO EXAMPLE");
        if (keysIn(state.blocks).indexOf(example.key) >= 0) return refuse("ALREADY USED");
        added = [makeBlock("EXAMPLE", example.size, [example.key])];
      } else if (id === "retrieve") {
        if ((game.stage.topk || []).indexOf(action.k) < 0) return refuse("NO RESULTS");
        added = docsToAdd(game, state, order, action.k);
        if (!added.length) return refuse("NO RESULTS");
      } else if (id === "tool") {
        var tool = game.tools.find(function (t) { return t.id === action.tool; });
        if (!tool || choicesOf(order, tool).indexOf(action.value) < 0) return refuse("NO TOOL");
        var call = (order.calls || []).find(function (c) { return c.tool === tool.id && c.value === action.value; });
        if (call && hasKeys(state, [call.key])) return refuse("ALREADY HERE");
        if (isLimited(game, state, tool.server)) return refuse("429 RATE LIMIT");
        added = [makeBlock("RESULT", (call && call.size) || size.RESULT, call ? [call.key] : [])];
        if (used(state) + usedOf(added) > game.stage.cap) return refuse("CONTEXT WINDOW EXCEEDED");
        info.invalid = !call ? "value" : hasKeys(state, call.after) ? null : "early";
        if (info.invalid) added = []; // 틀린 요청은 토큰만 쓰고 아무것도 가져오지 못한다
      } else if (id === "subagent") {
        var tasks = (action.tasks || []).map(function (i) { return (order.calls || [])[i]; });
        if (!tasks.length || tasks.length > game.config.subagent.max || tasks.indexOf(undefined) >= 0) return refuse("NO TASK");
        if (tasks.some(function (t) { return hasKeys(state, [t.key]); })) return refuse("ALREADY HERE");
        info.cost += tasks.reduce(function (sum, t) { return sum + agentCost(game, t); }, 0);
        // 동시에 보낸 다른 일의 결과는 볼 수 없으므로 지금 컨텍스트만 본다
        info.failed = tasks.filter(function (t) { return !hasKeys(state, t.after); });
        added = tasks.filter(function (t) { return info.failed.indexOf(t) < 0; })
          .map(function (t) { return makeBlock("RESULT", size.RESULT, [t.key]); });
      } else {
        return refuse("LOCKED");
      }
      info.blocks = state.blocks.concat(added);
    }

    if (usedOf(info.blocks) > game.stage.cap) return refuse("CONTEXT WINDOW EXCEEDED");
    if (info.cost > state.tokensLeft) return refuse("TOKEN BUDGET EXCEEDED");
    info.ok = true;
    return info;
  }

  // ── 판정 (SPEC 3.4) ──────────────────────────────────────

  function judgeGenerate(game, state, order) {
    var m = game.config.accuracy;
    var needs = order.needs || [];
    var have = keysIn(state.blocks);
    // causes: 정확도가 깎인 이유와 곱해진 값. 결과 화면의 조언에 쓴다
    var result = { accuracy: 1, trustLoss: 0, warnings: [], causes: [] };

    function lose(code, factor) {
      result.accuracy *= factor;
      result.causes.push({ code: code, factor: factor });
    }

    function hallucinate() {
      result.trustLoss = 1; // 한 주문에서 최대 1
      if (result.warnings.indexOf("HALLUCINATION") < 0) result.warnings.push("HALLUCINATION");
    }

    if (needs.indexOf("human") >= 0) {
      lose("human", 0);
      hallucinate();
      return result;
    }

    var facts = needs.filter(function (k) { return k.indexOf("ex:") !== 0; });
    var found = facts.filter(function (k) { return have.indexOf(k) >= 0; });
    if (found.length < facts.length) {
      var missing = facts.find(function (k) { return have.indexOf(k) < 0; });
      lose("missing-" + missing.split(":")[0], found.length / facts.length);
      hallucinate();
    }

    var missingExample = needs.some(function (k) { return k.indexOf("ex:") === 0 && have.indexOf(k) < 0; });
    if (missingExample) {
      lose("example", m.formatMismatch);
      result.warnings.push("FORMAT MISMATCH");
    }

    if (order.temp && order.temp !== state.temp) {
      if (state.temp === "mid") {
        lose("temp-" + order.temp, m.tempMid);
        result.warnings.push("TEMPERATURE OFF");
      } else {
        lose("temp-" + order.temp, m.tempOpposite);
        if (order.temp === "low") hallucinate();
        else result.warnings.push("TOO GENERIC");
      }
    }

    if (game.stage.rot && noise(state, order) * game.config.rotNoiseFactor > used(state)) {
      lose("rot", m.contextRot);
      result.warnings.push("CONTEXT ROT");
    }
    return result;
  }

  function judgeAsk(game, order) {
    if ((order.needs || []).indexOf("human") >= 0) return { accuracy: 1, trustLoss: 0, warnings: [], causes: [] };
    var factor = game.config.accuracy.overAsking;
    return { accuracy: factor, trustLoss: 0, warnings: ["OVER-ASKING"], causes: [{ code: "over-asking", factor: factor }] };
  }

  // ── 주문의 흐름 (SPEC 3.2) ────────────────────────────────

  function activate(game, state) {
    var size = game.config.blockSize.ORDER;
    if (state.active || state.orderIndex >= game.stage.orders.length) return state;
    if (used(state) + size > game.stage.cap) return state; // 자리가 날 때까지 기다린다
    return copy(state, {
      active: true,
      thought: false,
      blocks: state.blocks.concat([makeBlock("ORDER", size, [])])
    });
  }

  function finishOrder(game, state, verdict, timeLeftRatio) {
    return copy(state, {
      blocks: state.blocks.map(function (b) {
        if (b.kind === "ORDER") return makeBlock("HISTORY", b.size, []);
        if (b.kind === "THINK") return makeBlock("THINK", b.size, []);
        return b;
      }),
      trust: state.trust - verdict.trustLoss,
      active: false,
      orderIndex: state.orderIndex + 1,
      results: state.results.concat([{
        accuracy: verdict.accuracy,
        warnings: verdict.warnings,
        causes: verdict.causes,
        incident: verdict.trustLoss > 0,
        timeLeftRatio: timeLeftRatio === undefined ? 1 : timeLeftRatio
      }])
    });
  }

  // 스테이지가 끝났는지, 막혔는지 확인한다
  function settle(game, state) {
    if (state.trust <= 0 && !game.options.ignoreTrust) {
      return copy(state, { status: "fail", failReason: "TRUST LOST" });
    }
    if (state.orderIndex >= game.stage.orders.length) {
      var passed = averageAccuracy(state) >= game.config.clearAccuracy;
      return copy(state, { status: passed ? "clear" : "fail", failReason: passed ? null : "LOW ACCURACY" });
    }
    var previews = listActions(game, state).filter(function (a) { return a.type !== "temperature"; })
      .map(function (a) { return preview(game, state, a); });
    if (previews.some(function (p) { return (p.ok && !p.invalid) || p.reason === "429 RATE LIMIT"; })) return state;
    var noTokens = previews.some(function (p) { return p.reason === "TOKEN BUDGET EXCEEDED"; });
    return copy(state, { status: "fail", failReason: noTokens ? "OUT OF TOKENS" : "CONTEXT OVERFLOW" });
  }

  function deservesMercy(game, state, verdict) {
    var mercy = game.config.mercy;
    return !game.options.noMercy && !state.mercyUsed &&
      game.stage.id === mercy.stage && state.orderIndex === mercy.order &&
      verdict.warnings.indexOf("HALLUCINATION") >= 0;
  }

  // 명령을 실행한다. 거부되면 state는 그대로다.
  // 돌려주는 값: { ok, reason, cost, time, state, verdict(답을 냈을 때만), forgiven(봐줬는가),
  //   saved, invalid, failed(preview와 같다), recovered(429를 기다린 뒤 성공했는가) }
  // 호출 한도에 걸리면 토큰은 그대로지만 state에 대기 시간이 기록된다.
  function run(game, state, action, timeLeftRatio) {
    var info = preview(game, state, action);
    var result = { ok: info.ok, reason: info.reason, cost: info.cost, time: info.time, state: state, verdict: null, forgiven: false,
      saved: info.saved, invalid: info.invalid, failed: info.failed, recovered: false };
    if (info.reason === "429 RATE LIMIT") result.state = punish(game, state, toolOf(game, action).server);
    if (!info.ok) return result;

    if (action.type === "temperature") {
      result.state = copy(state, { temp: action.value });
      return result;
    }

    var fixed = state.blocks.filter(isFixed).length;
    var read = action.type === "clear" ? state.cached : commandOf(game, action.type).free ? state.cached : state.blocks.length;
    var next = copy(state, {
      blocks: info.blocks,
      // Compact와 Clear는 고정 블록 뒤를 모두 바꾸므로 할인이 거기서 끊긴다
      cached: action.type === "clear" || action.type === "compact" ? Math.min(read, fixed) : read,
      tokensLeft: state.tokensLeft - info.cost,
      spent: state.spent + info.cost,
      thought: state.thought || action.type === "think",
      log: state.log.concat([{
        type: action.type,
        orderIndex: state.orderIndex,
        wasted: info.invalid ? 1 : info.failed.length,
        tasks: action.tasks || [],
        added: keysIn(info.blocks.filter(function (b) { return state.blocks.indexOf(b) < 0; }))
      }])
    });
    var server = action.type === "tool" && toolOf(game, action).server;
    if (server) {
      result.recovered = serverOf(state, server).wait > 0;
      next.servers = Object.assign({}, state.servers);
      next.servers[server] = {
        calls: serverOf(state, server).calls.filter(function (t) { return t > state.now - game.config.rateLimit.window; }).concat([state.now]),
        until: 0, wait: 0
      };
    }
    if (action.type === "generate" || action.type === "ask") {
      var order = currentOrder(game, state);
      // 답을 추가하기 전 상태로 판정한다
      result.verdict = action.type === "ask" ? judgeAsk(game, order) : judgeGenerate(game, state, order);
      if (deservesMercy(game, state, result.verdict)) {
        result.forgiven = true;
        result.state = copy(state, { mercyUsed: true }); // 토큰도 블록도 명령 전으로 되돌린다
        return result;
      }
      next = finishOrder(game, next, result.verdict, timeLeftRatio);
    }
    result.state = settle(game, activate(game, next));
    return result;
  }

  function toolOf(game, action) { return game.tools.find(function (t) { return t.id === action.tool; }); }

  // 화면 쪽 시계가 흐른 시간을 알려준다. 호출 한도를 셀 때만 쓴다.
  function elapse(state, seconds) { return copy(state, { now: state.now + seconds }); }

  // 막혀 있는 MCP 서버와 남은 초
  function limits(state) {
    return Object.keys(state.servers).map(function (id) {
      return { server: id, left: state.servers[id].until - state.now };
    }).filter(function (l) { return l.left > 0; });
  }

  // 시간이 다 됐을 때 화면 쪽 시계가 부른다
  function timeout(game, state) {
    if (state.status !== "playing" || !state.active) return state;
    var verdict = { accuracy: 0, trustLoss: 1, warnings: ["TIMEOUT"], causes: [{ code: "timeout", factor: 0 }] };
    return settle(game, activate(game, finishOrder(game, state, verdict, 0)));
  }

  // 목록에서 1개부터 max개까지 고르는 모든 방법
  function combinations(items, max) {
    return items.reduce(function (all, item) {
      return all.concat(all.filter(function (c) { return c.length < max; }).map(function (c) { return c.concat(item); }));
    }, [[]]).slice(1);
  }

  // 지금 주문에서 누를 수 있는 모든 명령(선택지 포함)
  function listActions(game, state) {
    var list = [];
    var order = currentOrder(game, state);
    if (game.unlocked.temperature) {
      game.config.temps.forEach(function (t) { list.push({ type: "temperature", value: t }); });
    }
    game.config.commands.forEach(function (c) {
      if (!game.unlocked[c.id]) return;
      if (c.id === "fewshot") {
        (game.stage.examples || []).forEach(function (e) { list.push({ type: c.id, key: e.key }); });
      } else if (c.id === "retrieve") {
        (game.stage.topk || []).forEach(function (k) { list.push({ type: c.id, k: k }); });
      } else if (c.id === "tool") {
        game.tools.forEach(function (t) {
          choicesOf(order, t).forEach(function (v) { list.push({ type: c.id, tool: t.id, value: v }); });
        });
      } else if (c.id === "subagent") {
        var tasks = ((order && order.calls) || []).map(function (call, i) { return i; });
        combinations(tasks, game.config.subagent.max).forEach(function (t) { list.push({ type: c.id, tasks: t }); });
      } else {
        list.push({ type: c.id });
      }
    });
    return list;
  }

  // ── 점수 (SPEC 4장) ──────────────────────────────────────

  function average(numbers) {
    if (!numbers.length) return 0;
    return numbers.reduce(function (a, b) { return a + b; }, 0) / numbers.length;
  }

  function averageAccuracy(state) {
    // 0.7 × n ÷ n 같은 계산에서 생기는 소수점 오차를 없앤다
    return Number(average(state.results.map(function (r) { return r.accuracy; })).toFixed(9));
  }

  function score(game, state) {
    var s = game.config.score;
    var accuracy = averageAccuracy(state);
    var cost = state.spent > 0 ? Math.min(1, game.stage.par / state.spent) : 1;
    var latency = game.stage.patience === null ? 1 : average(state.results.map(function (r) {
      return Math.min(1, r.timeLeftRatio / s.latencyFullRatio);
    }));
    var incident = state.results.filter(function (r) { return r.incident; }).length;
    var points = Math.max(0, Math.round(
      accuracy * (s.base + s.cost * cost + s.latency * latency) - s.incident * incident));
    var grade = game.config.grades.find(function (g) { return points >= g.min; }).name;
    return { accuracy: accuracy, cost: cost, latency: latency, incident: incident, points: points, grade: grade };
  }

  // 토큰을 더 쓴 이유 하나를 고른다
  function costCause(game, state) {
    var fetched = {};
    var refetched = false, unusedDoc = false, unusedThink = false, unusedExample = false, cleaned = false, wasted = false, smallAgent = false;
    state.log.forEach(function (entry) {
      var order = game.stage.orders[entry.orderIndex];
      var needs = order.needs || [];
      if (entry.wasted) wasted = true;
      // 혼자 금방 할 수 있는 작은 일을 한 명에게만 맡긴 경우
      if (entry.tasks.length === 1 && !order.calls[entry.tasks[0]].size) smallAgent = true;
      if (entry.type === "compact" || entry.type === "clear") { cleaned = true; return; }
      entry.added.forEach(function (key) {
        var unused = needs.indexOf(key) < 0;
        if (entry.type === "retrieve") {
          if (fetched[key]) refetched = true;
          fetched[key] = true;
          if (unused) unusedDoc = true;
        }
        if (entry.type === "tool" || entry.type === "subagent") {
          if (fetched[key]) refetched = true;
          fetched[key] = true;
        }
        if (entry.type === "think" && unused && !order.plan) unusedThink = true;
        if (entry.type === "fewshot" && unused) unusedExample = true;
      });
    });
    if (wasted) return "wasted-call";
    if (refetched) return "refetch";
    if (smallAgent) return "small-agent";
    if (unusedDoc) return "unused-doc";
    if (unusedThink) return "unused-think";
    if (unusedExample) return "unused-example";
    if (game.stage.caching) return cleaned ? "cache-broken" : "heavy";
    return game.unlocked.clear && !cleaned ? "never-cleaned" : "heavy";
  }

  // 점수가 깎인 가장 큰 이유 하나의 코드. 깎인 것이 거의 없으면 null
  function review(game, state) {
    if (state.failReason === "OUT OF TOKENS" || state.failReason === "CONTEXT OVERFLOW") {
      return costCause(game, state);
    }
    var s = game.config.score;
    var scored = score(game, state);
    var full = s.base + s.cost + s.latency;
    var losses = {};
    function add(code, points) { losses[code] = (losses[code] || 0) + points; }

    state.results.forEach(function (r) {
      var lost = (1 - r.accuracy) * full / state.results.length;
      var total = r.causes.reduce(function (sum, c) { return sum + 1 - c.factor; }, 0);
      r.causes.forEach(function (c) { add(c.code, lost * (1 - c.factor) / total); });
      if (r.incident) {
        var culprit = r.causes.find(function (c) { return /^(human|missing-|temp-low|timeout)/.test(c.code); });
        add(culprit.code, s.incident);
      }
    });
    add(costCause(game, state), scored.accuracy * s.cost * (1 - scored.cost));
    add("latency", scored.accuracy * s.latency * (1 - scored.latency));

    var worst = Object.keys(losses).reduce(function (a, b) { return losses[b] > losses[a] ? b : a; });
    return losses[worst] >= game.config.reviewMinLoss ? worst : null;
  }

  var Engine = {
    createGame: createGame, start: start, run: run, preview: preview, timeout: timeout,
    listActions: listActions, choicesOf: choicesOf, agentCost: agentCost, elapse: elapse, limits: limits, used: used, noise: noise, isRelevant: isRelevant,
    currentOrder: currentOrder, averageAccuracy: averageAccuracy, score: score, review: review
  };
  if (typeof module !== "undefined" && module.exports) module.exports = Engine;
  else root.Engine = Engine;
})(typeof window !== "undefined" ? window : globalThis);
