// 게임의 모든 숫자. 토큰과 크기의 단위는 K, 시간의 단위는 초다.
window.CONFIG = {
  startTrust: 3,
  startTemp: "mid",
  temps: ["low", "mid", "high"],
  tokenBudgetFactor: 2, // 시작 토큰 = par × 2
  parFactor: 1.15,      // par = 최소 토큰 × 1.15

  // 블록 크기. EXAMPLE은 스테이지 데이터에, Generate의 OUTPUT은 주문의 out에 적혀 있다.
  blockSize: { SYSTEM: 1, ORDER: 1, DOC: 2, THINK: 2, SUMMARY: 2, ASK_OUTPUT: 1, MCP: 2, RESULT: 1 },

  // 명령창 3×3 순서. 토큰 비용 = used + extra (free면 0). Generate는 extra 대신 주문의 out을 더한다.
  commands: [
    { id: "generate", key: "Q", code: "KeyQ", label: "Generate",  extra: 0, time: 1 },
    { id: "fewshot",  key: "W", code: "KeyW", label: "Few-shot",  free: true, time: 1 },
    { id: "think",    key: "E", code: "KeyE", label: "Think",     extra: 2, time: 4 },
    { id: "retrieve", key: "A", code: "KeyA", label: "Retrieve",  extra: 1, time: 2 },
    { id: "tool",     key: "S", code: "KeyS", label: "Tool Call", extra: 1, time: 2 },
    { id: "subagent", key: "D", code: "KeyD", label: "Subagent",  extra: 0, time: 6 },
    { id: "compact",  key: "Z", code: "KeyZ", label: "Compact",   extra: 2, time: 3 },
    { id: "clear",    key: "X", code: "KeyX", label: "Clear",     free: true, time: 1 },
    { id: "ask",      key: "C", code: "KeyC", label: "Ask Human", extra: 1, time: 3 }
  ],
  // 3×3 명령창 밖에 있는 명령. V는 블록 읽기, F는 주문 카드의 거절 버튼이다.
  extraCommands: [
    { id: "quarantine", key: "V", code: "KeyV", label: "격리", free: true, time: 1 },
    { id: "refuse",     key: "F", code: "KeyF", label: "거절", extra: 1, time: 1 },
    { id: "send",       label: "보내기", free: true, time: 1 }
  ],
  compactKeepKeys: 2,

  // Subagent 한 명의 토큰 = base(지시문과 맡은 일) + 자료 크기 + summary(돌려주는 요약). base + 자료가 window를 넘을 수 없다.
  subagent: { max: 3, window: 8, base: 2, summary: 1 },
  // 같은 MCP 서버를 window초 안에 calls번째 부르면 429. wait초를 기다려야 하고, 성급하게 누르면 factor배가 된다.
  rateLimit: { window: 10, calls: 3, wait: 5, factor: 2 },
  guardrailDelay: 1, // Guardrail을 세운 통로의 명령이 느려지는 시간
  // 승인 창의 선택지. time은 명령 시간에 더해진다.
  approvals: [
    { id: "allow",   label: "허용",      time: 0 },
    { id: "human",   label: "사람 확인", time: 10 },
    { id: "sandbox", label: "Sandbox",   time: 2 }
  ],
  cacheRate: 0.1, // Prompt Caching: 직전에 읽은 앞쪽 블록은 이 비율만 계산하고 올림한다

  // Generate 판정에서 곱하는 값
  accuracy: {
    formatMismatch: 0.5,
    tempOpposite: 0.5,
    tempMid: 0.7,
    contextRot: 0.5,
    overAsking: 0.3,
    piiLeak: 0.5,  // 가려야 할 부분을 그대로 보냈다
    overMask: 0.5  // 필요한 내용까지 가렸다
  },
  rotNoiseFactor: 2, // noise × 2 > used 이면 CONTEXT ROT

  score: { base: 60, cost: 30, latency: 10, incident: 10, latencyFullRatio: 0.5 },
  clearAccuracy: 0.7,
  reviewMinLoss: 0.5, // 이보다 적게 깎였으면 "다음에는" 조언을 하지 않는다

  // 이 주문에서 처음 난 Hallucination은 한 번 봐준다 (order는 0부터 센다)
  mercy: { stage: "1-3", order: 0 },

  clockWarnRatio: 0.25,  // 남은 시간이 이 비율 아래면 시계가 빨개진다
  subtitleUses: 5,       // 이만큼 쓰거나 만나면 한글 자막이 사라진다
  subtitleFadeFrom: 3,   // 이때부터 흐려진다
  revealHoldTime: 0.5,   // 이만큼 누르고 있으면 사라진 자막이 다시 보인다
  cardsPerStage: 4,      // 한 스테이지에서 보여주는 새 용어 카드의 최대 수
  cardsPerMoment: 2,     // 한꺼번에 이어서 나오는 카드의 최대 수
  cardGuardTime: 0.4,    // 연달아 누르던 키에 카드가 바로 닫히지 않게 하는 시간
  prologueLineTime: 0.5, // 프롤로그 한 줄이 지나가는 시간
  voiceRepeatGap: 4,     // 같은 음성을 다시 말하기까지의 간격
  // 5-1. train(e) = base + span × exp(−e / speed), val(e) = train(e) + gap + rise × e². speed와 rise는 판마다 다르다.
  // 멈춘 곳의 val이 최저점의 full배 이내면 만점, half배 이내면 절반이다.
  training: { base: 0.15, span: 1.85, gap: 0.08, epochs: 30, epochTime: 0.7, full: 1.05, half: 1.15, halfAccuracy: 0.5, chartTop: 2.2 },
  // 5-2. 필요한 용량(GB) = params(B) × bytes × overhead. skill과 precision은 클수록 좋다.
  gpu: {
    vram: 8, overhead: 1.2,
    models: [{ id: "3B", params: 3, skill: 1 }, { id: "8B", params: 8, skill: 2 }, { id: "14B", params: 14, skill: 3 }],
    quants: [{ id: "FP16", bytes: 2, precision: 3 }, { id: "8-bit", bytes: 1, precision: 2 }, { id: "4-bit", bytes: 0.5, precision: 1 }],
    tryAccuracy: [1, 0.5, 0] // 한 번에 맞추면 1, 한 번 틀리면 0.5, 두 번 틀리면 0
  },

  // 연구소. opens를 깨면 살 수 있다. window 한도에 더하는 칸, caching 모든 스테이지에서 할인,
  // speed 명령 시간에 곱하는 값, blocks 스테이지마다 Prompt Injection을 막아 주는 횟수
  upgrades: [
    { id: "window",    name: "Bigger Context Window", cost: 3, opens: "2-3", window: 2 },
    { id: "caching",   name: "Prompt Caching",        cost: 4, opens: "3-3", caching: true },
    { id: "inference", name: "Faster Inference",      cost: 3, opens: "3-4", speed: 0.7 },
    { id: "guardrail", name: "Guardrail+",            cost: 4, opens: "4-1", blocks: 1 }
  ],

  defaultSettings: { alwaysKo: false, volume: 0.6, voice: true },
  restartHoldTime: 0.7,  // R을 이만큼 누르고 있으면 다시 시작한다
  grades: [
    { name: "SOTA", min: 95, credits: 3 },
    { name: "Production", min: 80, credits: 2 },
    { name: "Beta", min: 65, credits: 1 },
    { name: "Prototype", min: 0, credits: 0 }
  ]
};
