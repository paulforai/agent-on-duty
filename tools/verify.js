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
  "1-2": [18, 37, 43, 0.625, null],
  "1-3": [20, 66, 76, 0.20, 0.58],
  "2-1": [20, 48, 55, 0.25, 0.30],
  "2-2": [26, 59, 68, 0.00, 0.30],
  "2-3": [13, 51, 59, 0.20, 0.30],
  "3-1": [16, 42, 48, 0.00, 0.30],
  "3-2": [18, 95, 109, 0.34, 0.30],
  "3-3": [28, 52, 60, 0.25, 0.30],
  "3-4": [12, 108, 124, 0.00, 0.475]
};

// 3-2에서 꽂아야 하는 서버
const SERVERS = { "3-2": ["calendar", "files"] };

let failures = 0;
function check(name, actual, expected) {
  const ok = Object.is(actual, expected);
  if (!ok) failures++;
  console.log(`${ok ? "  OK " : "FAIL "} ${name}: ${actual}${ok ? "" : ` (기대값 ${expected})`}`);
}

// 최소 비용 탐색(다익스트라). 모든 주문을 정확도 1로 끝내는 가장 싼 경로를 찾는다.
// wipeAfter번 주문이 끝나면 반드시 Clear를 누르게 할 수도 있다(Prompt Caching이 끊기는 경우).
function cheapest(stageId, banned, servers = SERVERS[stageId], wipeAfter) {
  const game = Engine.createGame(CONFIG, STAGES, stageId, { unlimitedTokens: true, noMercy: true, noRateLimit: true, banned, servers });
  const keyOf = s => JSON.stringify([s.orderIndex, s.active, s.temp, s.thought, s.cached, s.blocks]);
  const buckets = [[{ state: Engine.start(game), path: [] }]]; // buckets[비용] = 그 비용의 상태들
  const visited = new Set();
  for (let cost = 0; cost < buckets.length; cost++) {
    const bucket = buckets[cost] || [];
    for (let i = 0; i < bucket.length; i++) { // 비용 0인 명령이 같은 칸에 추가될 수 있다
      const { state, path } = bucket[i];
      if (state.status === "clear") return { cost, path };
      const key = keyOf(state);
      if (visited.has(key)) continue;
      visited.add(key);
      for (const action of Engine.listActions(game, state)) {
        const r = Engine.run(game, state, action);
        if (!r.ok || r.invalid || r.failed.length || r.state.status === "fail") continue;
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
  const game = Engine.createGame(CONFIG, STAGES, stageId, { unlimitedTokens: true, ignoreTrust: true, noMercy: true, servers: SERVERS[stageId] });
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

const describe = a => ({ generate: "Generate", clear: "Clear", compact: "Compact", think: "Think", ask: "Ask Human" }[a.type]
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
check("Clear 금지 시 최소 토큰", noClear && noClear.cost, 72);

console.log("\n[2-1] 3장 추가 조건");
for (const id of ["3-1", "3-2", "3-3", "3-4"]) {
  check(`${id} 한 명령만 반복해서는 깰 수 없다`, spam(id, "generate") < CONFIG.clearAccuracy && spam(id, "ask") < CONFIG.clearAccuracy, true);
}
check("3-1 Tool Call 금지 시 경로", cheapest("3-1", ["tool"]), null);
check("3-1 Few-shot 금지 시 경로", cheapest("3-1", ["fewshot"]), null);
{
  const ids = STAGES.find(s => s.id === "3-2").servers.map(s => s.id);
  const pairs = ids.flatMap((a, i) => ids.slice(i + 1).map(b => [a, b]));
  check("3-2 만점 경로가 있는 서버 조합", pairs.filter(p => cheapest("3-2", [], p)).join(" / "), "calendar,files");
}
check("3-3 Tool Call 금지 시 경로", cheapest("3-3", ["tool"]), null);
{
  const broken = cheapest("3-3", [], undefined, 0);
  check("3-3 첫 주문 뒤 할인을 끊으면 par를 넘는다", broken.cost > 60, true);
  console.log("       최소 토큰:", broken.cost);
}
check("3-4 Subagent 금지 시 최소 토큰", cheapest("3-4", ["subagent"]).cost, 137);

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
  check(`${stage.id} 답 문구`, answers.length === stage.orders.length && answers.every(a => a.good && a.bad), true);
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
    { type: "retrieve", k: 1 }, { type: "generate" }, { type: "generate" }]) {
    const r = Engine.run(game, s, a, 0.5);
    if (!r.ok) throw new Error(r.reason);
    s = r.state;
  }
  const result = Engine.score(game, s);
  check("시간이 절반 남으면 Latency 만점", result.latency, 1);
  check("토큰 54K를 쓰면 Cost 만점(par 59K)", s.spent + "/" + result.cost, "54/1");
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
  const game = Engine.createGame(CONFIG, STAGES, "3-2", { servers: SERVERS["3-2"] });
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
  check("이미 읽은 앞쪽 2K는 10%(올림해서 1K)만 낸다", second.cost + "/" + second.saved, "6/1");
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
