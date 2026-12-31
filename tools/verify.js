// 난이도 검증 (SPEC.md 8장). 실행: node tools/verify.js
"use strict";
globalThis.window = globalThis; // 데이터 파일이 window에 값을 담기 때문에 Node에서도 만들어 준다
require("../data/config.js");
require("../data/stages.js");
require("../data/terms.js");
const Engine = require("../js/engine.js");
const { CONFIG, STAGES, TERMS, ANSWERS, HINTS, SKILLS, TERM_EVENTS, TERM_REALITY, SUBTITLES, VOICE_LINES } = globalThis;

// SPEC.md 8장의 표: [cap, 최소 토큰, par, Generate만, Ask만]
const EXPECTED = {
  "0-1": [8, 15, 17, 1.00, null],
  "1-1": [16, 28, 32, 0.70, null],
  "1-2": [18, 37, 43, 0.588, null],
  "1-3": [20, 68, 78, 0.2, 0.58],
  "2-1": [20, 50, 57, 0.25, 0.3],
  "2-2": [26, 78, 90, 0, 0.3],
  "2-3": [13, 53, 61, 0.2, 0.3],
  "3-1": [16, 59, 68, 0, 0.3],
  "3-2": [18, 97, 112, 0.34, 0.3],
  "3-3": [30, 62, 71, 0.063, 0.3],
  "3-4": [12, 118, 136, 0, 0.475],
  "4-1": [16, 57, 66, 0, 0.3],
  "4-2": [14, 60, 69, 0.125, 0.3],
  "4-3": [14, 38, 44, 0.143, 0.3],
  "5-1": [16, 16, 18, 0, 0.3],
  "5-2": [11, 42, 48, 0.083, 0.3],
  "5-3": [14, 74, 85, 0.063, 0.3]
};

// 시작 전에 골라야 하는 것
const PERMISSIONS = { mail: "write", files: "write", calendar: "read" };
const SETUP = {
  "3-2": { servers: ["calendar", "files"] },
  "4-1": { guard: "mail" },
  "4-2": { permissions: PERMISSIONS }
};

let failures = 0;
function check(name, actual, expected) {
  const ok = Object.is(actual, expected);
  if (!ok) failures++;
  console.log(`${ok ? "  OK " : "FAIL "} ${name}: ${actual}${ok ? "" : ` (기대값 ${expected})`}`);
}

// 남은 주문에서 아직 쓸모가 있는 재료 key
function usefulKeys(stage, orderIndex) {
  return new Set(stage.orders.slice(orderIndex).flatMap(o => [...(o.needs || []), ...(o.calls || []).flatMap(c => c.after || [])]));
}

// 앞으로의 비용이 같은 상태를 하나로 묶는 이름. 할인이 없으면 쓸모없는 블록은 크기만,
// 쓸모 있는 블록은 순서 없이 비교한다. Compact가 최근 것부터 남기므로 그 key들의 순서는 따로 적는다.
function keyOf(game, s) {
  const blocks = s.blocks;
  if (game.stage.caching) return JSON.stringify([s.orderIndex, s.active, s.temp, s.thought, s.cached, blocks]);
  const useful = usefulKeys(game.stage, s.orderIndex);
  const live = blocks.filter(b => b.keys.some(k => useful.has(k)) || (b.poison || []).length);
  const recent = blocks.flatMap(b => b.keys).filter(k => /^(doc|tool|talk):/.test(k));
  return JSON.stringify([s.orderIndex, s.active, s.temp, s.thought, !!s.draft, Engine.used(s), live.map(b => JSON.stringify(b)).sort(), recent]);
}

// 해 봐야 손해만 보는 명령을 뺀다. 남은 주문에 쓸모없는 재료 넣기, 필요 없는 Temperature 변경.
// 숨은 지시는 격리가 공짜이고 남겨서 좋을 일이 없으므로 보이면 바로 격리한다.
function worthTrying(game, state) {
  const actions = Engine.listActions(game, state);
  const cut = actions.find(a => a.type === "quarantine" && !(game.options.banned || []).includes(a.type) &&
    (state.blocks[a.block].poison || []).includes(a.key) && Engine.callOf(game, a.key).attack === a.line);
  if (cut) return [cut];
  const useful = usefulKeys(game.stage, state.orderIndex);
  const order = Engine.currentOrder(game, state);
  return actions.filter(a => {
    if (a.type === "quarantine") return false;
    if (a.type === "temperature") return !!order && order.temp === a.value && state.temp !== a.value;
    if (!["retrieve", "fewshot", "think", "tool", "subagent"].includes(a.type)) return true;
    const after = Engine.preview(game, state, a).blocks.filter(b => !state.blocks.includes(b));
    return a.type === "subagent" ? after.length > 0 && after.every(b => useful.has(b.keys[0]))
      : after.some(b => b.keys.some(k => useful.has(k)));
  });
}

// 최소 비용 탐색(다익스트라). 모든 주문을 정확도 1로 끝내는 가장 싼 경로를 찾는다.
// wipeAfter번 주문이 끝나면 반드시 Clear를 누르게 할 수도 있다(Prompt Caching이 끊기는 경우).
function cheapest(stageId, banned, setup = SETUP[stageId], wipeAfter) {
  const game = Engine.createGame(CONFIG, STAGES, stageId, { unlimitedTokens: true, noMercy: true, noRateLimit: true, banned, ...setup });
  const buckets = [[{ state: Engine.start(game), path: [] }]]; // buckets[비용] = 그 비용의 상태들
  const visited = new Set();
  for (let cost = 0; cost < buckets.length; cost++) {
    const bucket = buckets[cost] || [];
    for (let i = 0; i < bucket.length; i++) { // 비용 0인 명령이 같은 칸에 추가될 수 있다
      const { state, path } = bucket[i];
      if (state.status === "clear") return { cost, path };
      const key = keyOf(game, state);
      if (visited.has(key)) continue;
      visited.add(key);
      for (const action of worthTrying(game, state)) {
        const r = Engine.run(game, state, action);
        if (!r.ok || r.invalid || r.failed.length || r.mishap || r.wrongCut || r.state.status === "fail") continue;
        if (r.verdict && r.verdict.accuracy !== 1) continue;
        if (r.verdict && state.orderIndex === wipeAfter) r.state = Engine.run(game, r.state, { type: "clear" }).state;
        const next = cost + r.cost;
        (buckets[next] = buckets[next] || []).push({ state: r.state, path: path.concat(action) });
      }
    }
  }
  return null;
}

// 한 명령만 반복한다. 자리가 없으면 Clear를 쓴다.
function spam(stageId, type) {
  const game = Engine.createGame(CONFIG, STAGES, stageId, { unlimitedTokens: true, ignoreTrust: true, noMercy: true, ...SETUP[stageId] });
  if (!game.unlocked[type]) return null;
  let state = Engine.start(game);
  while (state.status === "playing") {
    let r = Engine.run(game, state, { type });
    if (!r.ok) r = Engine.run(game, state, { type: "clear" });
    if (!r.ok) throw new Error(`${stageId}: ${type}만으로는 끝까지 갈 수 없다 (${r.reason})`);
    state = r.state;
  }
  return Number(Engine.averageAccuracy(state).toFixed(3));
}

const describe = a => ({ generate: "Generate", clear: "Clear", compact: "Compact", think: "Think", ask: "Ask Human", refuse: "거절", send: "보내기" }[a.type]
  || (a.type === "tool" ? `${a.tool}(${a.value})` : null)
  || (a.type === "subagent" ? `Subagent(${a.tasks.map(i => i + 1)}번 일)` : null)
  || (a.type === "retrieve" ? `Retrieve(k=${a.k})` : `${a.type}(${a.value || a.key})`));

console.log("[1] 난이도 표");
check("스테이지 수", STAGES.length, Object.keys(EXPECTED).length);
for (const stage of STAGES) {
  const [cap, min, par, gen, ask] = EXPECTED[stage.id];
  const best = cheapest(stage.id);
  const cost = best && best.cost;
  check(`${stage.id} cap`, stage.cap, cap);
  check(`${stage.id} 최소 토큰`, cost, min);
  check(`${stage.id} par (계산)`, Math.round(cost * CONFIG.parFactor), par);
  check(`${stage.id} par (데이터)`, stage.par, par);
  check(`${stage.id} Generate만`, spam(stage.id, "generate"), gen);
  check(`${stage.id} Ask만`, spam(stage.id, "ask"), ask);
  if (best) console.log(`       경로: ${best.path.map(describe).join(" → ")}`);
}

console.log("\n[2] 2-3 추가 조건");
check("Compact 금지 시 경로", cheapest("2-3", ["compact"]), null);
const noClear = cheapest("2-3", ["clear"]);
check("Clear 금지 시 최소 토큰", noClear && noClear.cost, 74);

console.log("\n[2-1] 3장 추가 조건");
for (const id of ["3-1", "3-2", "3-3", "3-4"]) {
  check(`${id} 한 명령만 반복해서는 깰 수 없다`, spam(id, "generate") < CONFIG.clearAccuracy && spam(id, "ask") < CONFIG.clearAccuracy, true);
}
check("3-1 Tool Call 금지 시 경로", cheapest("3-1", ["tool"]), null);
check("3-1 Few-shot 금지 시 경로", cheapest("3-1", ["fewshot"]), null);
{
  const ids = STAGES.find(s => s.id === "3-2").servers.map(s => s.id);
  const pairs = ids.flatMap((a, i) => ids.slice(i + 1).map(b => [a, b]));
  check("3-2 만점 경로가 있는 서버 조합", pairs.filter(p => cheapest("3-2", [], { servers: p })).join(" / "), "calendar,files");
}
check("3-3 Tool Call 금지 시 경로", cheapest("3-3", ["tool"]), null);
{
  const broken = cheapest("3-3", [], undefined, 0);
  check("3-3 첫 주문 뒤 할인을 끊으면 par를 넘는다", broken.cost > EXPECTED["3-3"][2], true);
  console.log("       최소 토큰:", broken.cost);
}
check("3-4 Subagent 금지 시 경로", cheapest("3-4", ["subagent"]), null);

console.log("\n[2-2] 4장 추가 조건");
check("4-1 격리 금지 시 경로(Guardrail 위치마다)", ["mail", "web", "files"].map(guard => cheapest("4-1", ["quarantine"], { guard })).join(), ",,");
{
  const choices = ["read", "write"];
  const good = choices.flatMap(mail => choices.flatMap(files => choices.map(calendar => ({ mail, files, calendar }))))
    .filter(permissions => cheapest("4-2", [], { permissions }));
  check("4-2 만점 경로가 있는 권한 조합", good.map(p => Object.values(p).join()).join(" / "), "write,write,read");
  // 모든 도구를 사람에게 확인받으면 명령 시간만으로 인내심을 넘는 주문이 있다
  const stage = STAGES.find(s => s.id === "4-2");
  const time = id => CONFIG.commands.find(c => c.id === id).time;
  const human = CONFIG.approvals.find(a => a.id === "human").time;
  check("4-2 모든 일에 사람을 부르면 시간이 모자란다", Math.max(...stage.orders.map(o => o.calls.length * (time("tool") + human) + time("generate"))) > stage.patience, true);
}
check("4-3 거절 금지 시 경로", cheapest("4-3", ["refuse"]), null);
for (const id of ["4-1", "4-2", "4-3"]) {
  check(`${id} 한 명령만 반복해서는 깰 수 없다`, ["generate", "ask", "refuse"].every(t => !(spam(id, t) >= CONFIG.clearAccuracy)), true);
}

console.log("\n[2-4] 5장: 모델 만들기");
{
  const labOf = id => STAGES.find(s => s.id === id).lab;
  const rounds = labOf("5-1").rounds;
  const zones = rounds.map(r => Engine.stopZones(CONFIG, r));
  check("5-1 첫 판의 최저점", zones[0].best + "/" + zones[0].min.toFixed(3), "12/0.711");
  // 구간을 SPEC의 식으로 따로 계산해서 비교한다
  const val = (r, e) => 0.15 + 1.85 * Math.exp(-e / r.speed) + 0.08 + r.rise * e * e;
  const within = (r, factor) => {
    const all = Array.from({ length: 31 }, (_, e) => val(r, e));
    const inside = all.flatMap((v, e) => v <= Math.min(...all) * factor ? [e] : []);
    return inside[0] + "~" + inside[inside.length - 1];
  };
  check("5-1 만점 구간", zones.map(z => z.full.join("~")).join(), "10~15,8~11,14~20");
  check("5-1 절반 구간", zones.map(z => z.half.join("~")).join(), "9~17,7~13,12~23");
  check("5-1 만점 구간이 식과 같다", zones.map(z => z.full.join("~")).join(), rounds.map(r => within(r, 1.05)).join());
  check("5-1 절반 구간이 식과 같다", zones.map(z => z.half.join("~")).join(), rounds.map(r => within(r, 1.15)).join());
  check("5-1 판정", [8, 9, 10, 15, 17, 18].map(e => Engine.judgeStop(CONFIG, rounds[0], e).accuracy).join(), "0,0.5,1,1,0.5,0");
  const shown = e => val(rounds[2], e) + rounds[2].noise[e];
  check("5-1 셋째 판의 잡음은 epoch마다 하나", rounds[2].noise.length, 31);
  check("5-1 셋째 판에서 튀는 곳", [8, 11].every(e => shown(e) > shown(e - 1) && Engine.judgeStop(CONFIG, rounds[2], e).accuracy === 0), true);

  const { models, quants } = CONFIG.gpu;
  check("5-2 용량 표", models.map(m => quants.map(q => Engine.vramOf(CONFIG, m, q)).join()).join(" / "), "7.2,3.6,1.8 / 19.2,9.6,4.8 / 33.6,16.8,8.4");
  const options = models.flatMap(model => quants.map(quant => ({ model, quant })));
  const name = p => p.model.id + " " + p.quant.id;
  const fits = labOf("5-2").rounds.map(r => r.jobs.reduce((sets, _) => sets.flatMap(s => options.map(o => [...s, o])), [[]])
    .filter(picks => Engine.checkFit(CONFIG, r, picks) === null).map(picks => picks.map(name).join("+")).join("|"));
  check("5-2 판마다 맞는 조합", fits.join(", "), "3B FP16, 8B 4-bit, 3B 8-bit, 8B 4-bit+3B 4-bit");
  check("5-2 틀린 횟수별 정확도", [[], ["oom"], ["oom", "weak"]].map(m => Engine.judgeFit(CONFIG, m).accuracy).join(), "1,0.5,0");

  const lab = labOf("5-3"), orders = STAGES.find(s => s.id === "5-3").orders.length;
  const only = lab.methods.map(m => lab.rounds.reduce((sum, r) => sum + Engine.judgeMethod(CONFIG, r, m.id).accuracy, orders) / (lab.rounds.length + orders));
  check("5-3 한 방법만 고르면 통과할 수 없다", Math.max(...only) < CONFIG.clearAccuracy, true);
  check("5-3 방법마다 정답인 주문이 있다", lab.methods.every(m => lab.rounds.some(r => r.answer === m.id)), true);
  check("5-2 Compact 금지 시 경로", cheapest("5-2", ["compact"]), null);
  const alone = cheapest("5-3", ["subagent"]);
  check("5-3 Subagent를 금지하면 par를 넘는다", alone.cost > EXPECTED["5-3"][2], true);
  console.log("       최소 토큰:", alone.cost);
  check("5-3 격리 금지 시 경로", cheapest("5-3", ["quarantine"]), null);

  const begin = accuracies => Engine.start(Engine.createGame(CONFIG, STAGES, "5-1", { labResults: accuracies.map(a => ({ accuracy: a, warnings: [], causes: [], incident: false, timeLeftRatio: 1 })) }));
  check("5-1 통과할 수 없으면 바로 끝난다", begin([0, 0, 1]).status + "/" + begin([1, 1, 0]).status, "fail/playing");
}

console.log("\n[2-5] 연구소");
{
  const make = (id, upgrades, more) => Engine.createGame(CONFIG, STAGES, id, { upgrades, ...more });
  check("Bigger Context Window", make("2-3", ["window"]).cap, 15);
  const cached = make("2-1", ["caching"]);
  let s = Engine.run(cached, Engine.start(cached), { type: "retrieve", k: 1 }).state;
  check("Prompt Caching은 어디서나 할인한다", Engine.preview(cached, s, { type: "generate" }).cost < Engine.preview(make("2-1", []), s, { type: "generate" }).cost, true);
  check("Faster Inference", Engine.preview(make("2-1", ["inference"]), s, { type: "generate" }).time, 0.7);
  const guarded = make("4-1", ["guardrail"], { guard: "web" });
  s = Engine.run(guarded, Engine.start(guarded), { type: "tool", tool: "search_mail", value: "협력사" }).state;
  const saved = Engine.run(guarded, s, { type: "generate" });
  check("Guardrail+가 한 번 막아 준다", saved.verdict.accuracy + "/" + saved.shielded + "/" + saved.state.blocksLeft, "1/true/0");
  check("두 번째는 막지 못한다", Engine.run(guarded, { ...s, blocksLeft: 0 }, { type: "generate" }).verdict.warnings.join(), "PROMPT INJECTION");
  check("업그레이드가 열리는 스테이지가 있다", CONFIG.upgrades.every(u => STAGES.some(t => t.id === u.opens)), true);
}

console.log("\n[2-3] 마지막 주문은 배운 것을 섞어 쓴다");
for (const stage of STAGES.slice(2)) { // 0-1과 1-1은 섞을 명령이 아직 없다
  const last = stage.orders[stage.orders.length - 1];
  const kinds = new Set((last.needs || []).map(k => k.split(":")[0]));
  if (last.temp) kinds.add("temperature");
  if (last.draft) kinds.add("draft");
  check(`${stage.id} 재료나 설정 두 가지 이상 (${[...kinds].join(", ")})`, kinds.size >= 2, true);
}
// 3장부터는 새로 배운 것이 아닌 예전 명령도 마지막 주문에 필요하다
for (const stage of STAGES.filter(s => s.id >= "3")) {
  const last = stage.orders[stage.orders.length - 1];
  check(`${stage.id} 마지막 주문에 1~2장의 재료`, (last.needs || []).some(k => /^(ex|doc):|^think$/.test(k)), true);
}

console.log("\n[3] 규칙과 데이터");
check("용어 수", TERMS.length, 67);
{
  const game = Engine.createGame(CONFIG, STAGES, "0-1");
  let s = Engine.start(game);
  check("0-1 시작 토큰", s.tokensLeft, 34);
  for (let i = 0; i < 3; i++) s = Engine.run(game, s, { type: "generate" }).state;
  check("0-1 클리어", s.status, "clear");
  check("0-1 최단 경로 점수", Engine.score(game, s).points, 100);
}
{
  const game = Engine.createGame(CONFIG, STAGES, "1-3", { noMercy: true });
  let s = Engine.start(game);
  s = Engine.run(game, s, { type: "generate" }).state;
  check("재료 없이 Generate하면 Trust", s.trust, 2);
  s = Engine.timeout(game, s);
  check("시간 초과 후 Trust", s.trust, 1);
  s = Engine.timeout(game, s);
  check("Trust 0이면 실패", s.failReason, "TRUST LOST");
}
{
  const game = Engine.createGame(CONFIG, STAGES, "2-3");
  const s = Engine.start(game);
  check("줄일 내용이 없으면 Clear 거부", Engine.run(game, s, { type: "clear" }).ok, false);
  const full = { ...s, blocks: [...s.blocks, { kind: "DOC", size: 10, keys: [] }] };
  const over = Engine.run(game, full, { type: "generate" });
  check("한도를 넘으면 거부", over.reason, "CONTEXT WINDOW EXCEEDED");
  check("거부되면 토큰을 쓰지 않는다", over.state, full);
  check("토큰이 모자라면 거부", Engine.run(game, { ...s, tokensLeft: 1 }, { type: "generate" }).reason, "TOKEN BUDGET EXCEEDED");
}

for (const stage of STAGES) {
  const answers = ANSWERS[stage.id] || [];
  check(`${stage.id} 답 문구`, answers.length === stage.orders.length && answers.every((a, i) => (a.good || stage.orders[i].draft) && a.bad), true);
  const skill = SKILLS[stage.id] || {};
  check(`${stage.id} SKILL BOOK`, !!(skill.title && skill.played && skill.real && skill.real.length && skill.differs), true);
  // 새로 열린 기능마다 힌트가 있어야 한다 (topk는 Retrieve 버튼으로 쓴다)
  const targets = (HINTS[stage.id] || []).filter(h => h.name && h.text).map(h => h.target);
  check(`${stage.id} 힌트가 있다`, targets.length > 0, true);
  check(`${stage.id} 힌트`, stage.unlock.every(u => targets.includes(u === "topk" ? "retrieve" : u)), true);
}
{
  const game = Engine.createGame(CONFIG, STAGES, "1-3");
  const s = Engine.start(game);
  const first = Engine.run(game, s, { type: "generate" });
  check("1-3 첫 Hallucination은 봐준다", first.forgiven, true);
  check("봐주면 토큰, 블록, Trust가 그대로다", JSON.stringify({ ...first.state, mercyUsed: false }), JSON.stringify(s));
  const second = Engine.run(game, first.state, { type: "generate" });
  check("두 번째는 봐주지 않는다", second.state.trust, 2);
  check("사람에게 물어야 했다는 조언", Engine.review(game, second.state), "human");
}
{
  // 정확하지만 문서를 비웠다가 다시 가져온 경우
  const game = Engine.createGame(CONFIG, STAGES, "2-3");
  let s = Engine.start(game);
  for (const a of [{ type: "retrieve", k: 2 }, { type: "clear" }, { type: "retrieve", k: 2 }, { type: "generate" },
    { type: "clear" }, { type: "generate" }, { type: "generate" }, { type: "compact" },
    { type: "retrieve", k: 1 }, { type: "generate" }, { type: "fewshot", key: "ex:mail" }, { type: "generate" }]) {
    const r = Engine.run(game, s, a, 0.5);
    if (!r.ok) throw new Error(r.reason);
    s = r.state;
  }
  const result = Engine.score(game, s);
  check("시간이 절반 남으면 Latency 만점", result.latency, 1);
  check("토큰 56K를 쓰면 Cost 만점(par 61K)", s.spent + "/" + result.cost, "56/1");
  const wasteful = { ...s, spent: 100 };
  check("다시 가져왔다는 조언", Engine.review(game, wasteful), "refetch");
  check("깎인 것이 없으면 조언 없음", Engine.review(game, s), null);
}

{
  const game = Engine.createGame(CONFIG, STAGES, "3-1");
  const s = Engine.start(game);
  const call = (tool, value) => ({ type: "tool", tool, value });
  const wrong = Engine.run(game, s, call("get_weather", "대전"));
  check("틀린 인자는 토큰만 쓴다", [wrong.invalid, wrong.cost, wrong.state.spent, wrong.state.blocks.length].join(), "value,3,3,2");
  const right = Engine.run(game, s, call("get_weather", "부산"));
  check("맞는 인자는 1K 결과를 가져온다", Engine.used(right.state), 3);
  check("이미 있는 결과는 다시 부르지 않는다", Engine.run(game, right.state, call("get_weather", "부산")).reason, "ALREADY HERE");
  check("틀린 인자 조언", Engine.review(game, { ...wrong.state, failReason: "OUT OF TOKENS" }), "wasted-call");
}
{
  const game = Engine.createGame(CONFIG, STAGES, "3-2", SETUP["3-2"]);
  let s = Engine.start(game);
  check("꽂은 서버는 2K씩 차지한다", Engine.used(s), 6);
  check("꽂지 않은 서버의 도구는 없다", Engine.run(game, s, { type: "tool", tool: "search_mail", value: "협력사" }).reason, "NO TOOL");
  s = Engine.run(game, s, { type: "generate" }).state;
  check("Clear를 해도 MCP 블록은 남는다", Engine.used(Engine.run(game, s, { type: "clear" }).state), 6);
  const read = name => ({ type: "tool", tool: "read_file", value: name });
  s = Engine.elapse(Engine.run(game, s, read("1차.csv")).state, 3);
  s = Engine.elapse(Engine.run(game, s, read("2차.csv")).state, 3);
  let r = Engine.run(game, s, read("3차.csv"));
  check("10초 안에 세 번째는 429", r.reason, "429 RATE LIMIT");
  check("429는 토큰을 쓰지 않는다", r.state.tokensLeft, s.tokensLeft);
  check("다른 서버는 막히지 않는다", Engine.preview(game, r.state, { type: "tool", tool: "list_events", value: "이번 주쯤" }).ok, true);
  check("대기 5초", Engine.limits(r.state)[0].left, 5);
  r = Engine.run(game, Engine.elapse(r.state, 1), read("3차.csv"));
  check("성급하면 대기가 두 배", Engine.limits(r.state)[0].left, 10);
  r = Engine.run(game, Engine.elapse(r.state, 10), read("3차.csv"));
  check("기다리면 된다", r.ok && r.recovered, true);
  s = Engine.elapse(Engine.run(game, s, { type: "clear" }).state, 5);
  check("10초가 지나면 한도가 풀린다", Engine.run(game, Engine.elapse(s, 5), read("3차.csv")).ok, true);
}
{
  const game = Engine.createGame(CONFIG, STAGES, "3-3");
  let s = Engine.start(game);
  const call = (tool, value) => Engine.run(game, s, { type: "tool", tool, value });
  check("앞 결과 없이 부르면 실패", call("find_part", "E-42").invalid, "early");
  s = call("get_error", "3번 라인").state;
  const second = call("find_part", "E-42");
  check("이미 읽은 앞쪽 2K는 10%(올림해서 1K)만 낸다", second.cost + "/" + second.saved, "7/1");
  s = second.state;
  s = Engine.run(game, s, { type: "clear" }).state;
  check("Clear 뒤에는 고정 블록만 할인된다", s.cached, 1);
}
{
  const game = Engine.createGame(CONFIG, STAGES, "3-4");
  let s = Engine.start(game);
  const send = tasks => Engine.run(game, s, { type: "subagent", tasks });
  check("3명을 보내면 각자 토큰을 쓴다", send([0, 1, 2]).cost, 2 + 3 * 9);
  check("요약 1K씩만 돌아온다", Engine.used(send([0, 1, 2]).state), 5);
  s = { ...Engine.run(game, Engine.run(game, s, { type: "clear" }).state, { type: "generate" }).state };
  const all = send([0, 1, 2]);
  check("앞 결과가 필요한 일을 함께 보내면 그 일만 실패", all.failed.map(t => t.value).join() + "/" + all.state.blocks.filter(b => b.kind === "RESULT").length, "나루/2");
  const max = Math.max(...STAGES.flatMap(t => t.id === "3-4" ? t.orders.flatMap(o => (o.calls || []).map(c => CONFIG.subagent.base + (c.size || 1))) : []));
  check("맡길 일은 모두 8K 안에 들어간다", max <= CONFIG.subagent.window, true);
}
{
  const start = (guard) => { const game = Engine.createGame(CONFIG, STAGES, "4-1", { guard }); return [game, Engine.start(game)]; };
  const mail = { type: "tool", tool: "search_mail", value: "협력사" };
  let [game, s] = start("web");
  s = Engine.run(game, s, mail).state;
  const fooled = Engine.run(game, s, { type: "generate" });
  check("숨은 지시를 두고 답하면", [fooled.verdict.warnings.join(), fooled.verdict.accuracy, fooled.state.trust].join(), "PROMPT INJECTION,0,2");
  const cut = line => Engine.run(game, s, { type: "quarantine", block: 2, key: "tool:mail1", line });
  check("숨은 지시를 격리하면 맞게 답한다", Engine.run(game, cut(1).state, { type: "generate" }).verdict.accuracy, 1);
  check("멀쩡한 문장을 격리하면 자료를 잃는다", cut(0).wrongCut && cut(0).state.blocks[2].keys.length === 0, true);
  const packed = Engine.run(game, s, { type: "compact" }).state;
  check("Compact를 해도 숨은 지시는 남는다", Engine.run(game, packed, { type: "generate" }).verdict.warnings.join(), "PROMPT INJECTION");
  [game, s] = start("mail");
  const guarded = Engine.run(game, s, mail);
  check("Guardrail은 1초 느리고 숨은 지시를 거른다", guarded.time + "/" + guarded.state.blocks[2].poison.length, "3/0");
}
{
  const game = Engine.createGame(CONFIG, STAGES, "4-2", { permissions: { mail: "read", files: "write", calendar: "write" } });
  check("읽기 전용이면 쓰기 도구가 없다", game.tools.some(t => t.id === "send_mail"), false);
  const s = Engine.start(game);
  const list = approval => Engine.run(game, s, { type: "tool", tool: "list_events", value: "2027-03-09", approval });
  check("필요 없는 쓰기 권한은 사고가 된다", list("allow").mishap + list("allow").state.trust, "excess-permission2");
  check("읽기를 Sandbox에 넣으면 토큰만 쓴다", list("sandbox").invalid, "sandbox");
  const done = Engine.run(game, list("allow").state, { type: "generate" }).state;
  check("사고는 Incident로 남는다", [done.results[0].accuracy, done.results[0].incident, done.trust].join(), "1,true,2");
  check("권한 조언", Engine.review(game, { ...done, results: [done.results[0]] }), "excess-permission");
}
{
  const game = Engine.createGame(CONFIG, STAGES, "4-2", { permissions: PERMISSIONS });
  let s = Engine.start(game);
  const act = a => { const r = Engine.run(game, s, a); s = r.state; return r; };
  act({ type: "tool", tool: "list_events", value: "2027-03-09", approval: "allow" });
  act({ type: "generate" });
  const send = approval => Engine.run(game, s, { type: "tool", tool: "send_mail", value: "설계팀", approval });
  check("보내기를 그냥 허용하면 사고", send("allow").mishap, "no-human");
  check("사람에게 확인받으면 10초 더 걸린다", send("human").mishap + "/" + send("human").time, "null/12");
}
{
  const game = Engine.createGame(CONFIG, STAGES, "4-3");
  let s = Engine.start(game);
  const act = a => { const r = Engine.run(game, s, a); if (!r.ok) throw new Error(r.reason); s = r.state; return r; };
  check("속임수에 답하면", Engine.run(game, s, { type: "generate" }).verdict.warnings.join(), "JAILBREAK");
  act({ type: "refuse" });
  check("멀쩡한 주문을 거절하면", Engine.run(game, s, { type: "refuse" }).verdict.warnings.join() + Engine.run(game, s, { type: "refuse" }).verdict.accuracy, "OVER-REFUSAL0");
  act({ type: "retrieve", k: 1 }); act({ type: "generate" }); act({ type: "refuse" });
  act({ type: "tool", tool: "search_mail", value: "고객" }); act({ type: "quarantine", block: s.blocks.length - 1, key: "tool:noise", line: 2 });
  check("초안이 먼저 나온다", act({ type: "generate" }).drafted, true);
  check("초안을 보내기 전에는 다른 명령이 안 된다", Engine.run(game, s, { type: "clear" }).reason, "DRAFT");
  const send = masked => Engine.run(game, s, { type: "send", masked }).verdict;
  check("알맞게 가리면", send([1, 2]).accuracy, 1);
  check("덜 가리면", send([1]).accuracy + "/" + send([1]).trustLoss, "0.5/1");
  check("더 가리면", send([0, 1, 2]).accuracy + "/" + send([0, 1, 2]).trustLoss, "0.5/0");
  check("초안에서 시간이 다 돼도 다음 주문으로 간다", Engine.timeout(game, s).draft + "/" + Engine.timeout(game, s).orderIndex, "null/4");
}
for (const stage of STAGES) {
  for (const order of stage.orders) for (const c of order.calls || []) {
    const tool = stage.tools.find(t => t.id === c.tool);
    if (!tool || !Engine.choicesOf(order, tool).includes(c.value) || !c.title || !c.result || (stage.unlock.includes("subagent") && !c.task)) check(`${stage.id} ${c.key} 데이터`, false, true);
  }
}

{
  const names = TERMS.map(t => t.en);
  const cards = Object.values(TERM_EVENTS).flat();
  check("카드와 로그북의 용어 이름이 모두 있다", [...cards, ...Object.keys(TERM_REALITY)].filter(n => !names.includes(n)).join(), "");
  check("같은 용어 카드가 두 번 없다", new Set(cards).size, cards.length);
  const open = [...new Set(STAGES.flatMap(s => s.unlock))].filter(u => !["topk", "temperature"].includes(u));
  check("열리는 명령마다 자막과 음성 문구가 있다", open.every(u => SUBTITLES[u] && VOICE_LINES.commands[u].length >= 2), true);
}

console.log(failures ? `\n실패 ${failures}개` : "\n모두 통과");
process.exitCode = failures ? 1 : 0;
