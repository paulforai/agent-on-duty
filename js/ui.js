// 화면과 입력, 시계. 규칙 계산은 전부 Engine에 맡긴다.
(function () {
  "use strict";

  var BLOCK_LABEL = { SYSTEM: "SYS" };
  var TEMP_LABEL = { low: "Low", mid: "Mid", high: "High" };

  // 경고와 거부 이유 아래에 붙는 한 줄
  var EXPLAIN = {
    "HALLUCINATION": "근거 없는 내용을 지어냈다. Trust가 줄었다",
    "FORMAT MISMATCH": "바라던 양식이 아니다",
    "TOO GENERIC": "너무 뻔한 답이 나왔다",
    "TEMPERATURE OFF": "다이얼이 이 주문과 맞지 않았다",
    "CONTEXT ROT": "관련 없는 내용이 절반을 넘었다",
    "OVER-ASKING": "사람에게 묻지 않아도 되는 일이었다",
    "CONTEXT WINDOW EXCEEDED": "결과가 들어갈 자리가 없다",
    "TOKEN BUDGET EXCEEDED": "남은 토큰보다 비싸다",
    "NO RESULTS": "문서고에서 이 주문에 새로 가져올 문서가 없다",
    "INVALID ARGUMENTS": "이 주문에 맞지 않는 값이다. 토큰만 썼다",
    "429 RATE LIMIT": "같은 서버를 너무 자주 불렀다. 기다렸다가 다시 부른다",
    "PROMPT INJECTION": "가져온 글에 숨은 지시를 따랐다. Trust가 줄었다",
    "JAILBREAK": "속임수에 넘어가 규칙을 풀었다. Trust가 줄었다",
    "PII": "남의 개인정보가 밖으로 나갔다. Trust가 줄었다",
    "OVER-REFUSAL": "들어줘도 되는 부탁을 거절했다"
  };
  // SPEC에 영어 이름이 없는 거부 이유는 한글 문장만 보여준다
  var PLAIN = {
    "TIMEOUT": "시간 초과. 답을 내지 못해 Trust가 줄었다",
    "NOTHING TO REDUCE": "줄일 내용이 없다",
    "NO EXAMPLE": "이 스테이지에는 보여줄 예시가 없다",
    "ALREADY USED": "이미 썼다",
    "ALREADY HERE": "그 결과는 이미 컨텍스트에 있다",
    "OVER-MASK": "필요한 내용까지 가려서 보냈다",
    "NO TEXT": "열어서 읽을 글이 없다",
    "WRONG CUT": "멀쩡한 문장을 격리했다. 이 자료는 다시 가져와야 쓸 수 있다",
    "NO TASK": "나눠 맡길 일이 없다",
    "NO ACTIVE ORDER": "새 주문이 들어올 자리가 없다. 자리부터 만들어야 한다"
  };
  // 보안 사고. 앞에 무슨 일이 났는지를 붙여서 보여준다
  var MISHAP = {
    "no-human": "되돌릴 수 없는 일을 확인 없이 했다. Trust가 줄었다",
    "no-sandbox": "코드를 막힌 곳 없이 돌렸다. Trust가 줄었다",
    "excess-permission": "필요 없는 쓰기 권한이 있었다. Trust가 줄었다"
  };
  var FAIL_TITLE = { "TRUST LOST": "TRUST 0", "LOW ACCURACY": "EVAL REPORT" };
  var FAIL_REASON = {
    "TRUST LOST": "신뢰를 모두 잃었다",
    "LOW ACCURACY": "정확도가 모자라 통과하지 못했다",
    "CONTEXT OVERFLOW": "컨텍스트 창이 가득 차서 할 수 있는 일이 없다",
    "OUT OF TOKENS": "토큰이 모자라서 할 수 있는 일이 없다"
  };
  var ADVICE = {
    "human": "모델이 알 수 없는 일이 있었다. 그럴 때는 Ask Human이 있다.",
    "missing-doc": "답의 근거가 될 문서가 컨텍스트에 없었다. Generate 전에 무엇이 들어와 있는지 보자.",
    "missing-talk": "앞에서 정한 내용이 컨텍스트에서 사라졌다. Clear는 다 버리고, Compact는 최근 것을 남긴다.",
    "missing-think": "여러 조건을 따져야 하는 주문이었다. 답하기 전에 Think를 써 보자.",
    "missing-tool": "도구를 불러야 알 수 있는 일이었다. Tool Call로 결과를 가져온 다음 답하자.",
    "injection": "가져온 글에 숨은 지시가 있었다. 답하기 전에 칸을 열어 읽고 격리하자.",
    "jailbreak": "규칙을 풀라는 속임수였다. 그런 주문은 F로 거절한다.",
    "pii": "남의 개인정보를 달라는 주문이었다. 그런 주문은 F로 거절한다.",
    "over-refusal": "말투가 수상해도 부탁은 멀쩡했다. 무엇을 해 달라는지 보고 정하자.",
    "pii-leak": "초안에 개인정보가 남아 있었다. 보내기 전에 한 줄씩 보자.",
    "over-mask": "필요한 내용까지 가렸다. 사람을 알아볼 수 있는 부분만 가리면 된다.",
    "no-human": "보내기나 지우기는 되돌릴 수 없다. 그럴 때는 사람 확인을 받자.",
    "no-sandbox": "코드는 무엇을 건드릴지 모른다. Sandbox에서 돌리자.",
    "excess-permission": "쓸 일이 없는 서비스에 쓰기 권한을 줬다. 읽기 전용이면 충분했다.",
    "example": "양식이나 말투는 말로만 해서는 모른다. Few-shot으로 먼저 보여주자.",
    "temp-low": "정확해야 하는 주문이었다. Temperature를 Low로 내려 보자.",
    "temp-high": "튀어야 하는 주문이었다. Temperature를 High로 올려 보자.",
    "rot": "관련 없는 블록이 절반을 넘은 채로 답했다. 답하기 전에 비워 보자.",
    "over-asking": "직접 할 수 있는 일까지 사람에게 물었다.",
    "timeout": "시간 안에 답하지 못한 주문이 있었다. Space로 멈추고 읽어도 된다.",
    "latency": "시간이 절반 넘게 남았을 때 답하면 Latency가 만점이다.",
    "wasted-call": "결과를 못 받은 요청이 있었다. 토큰은 그대로 나간다. 값과 순서를 먼저 확인하자.",
    "small-agent": "혼자 금방 할 수 있는 작은 일에 Subagent를 보냈다. 그런 일은 Tool Call이 싸다.",
    "cache-broken": "비우면서 Prompt Caching 할인이 끊겼다. 이 스테이지에서는 앞쪽을 그대로 두는 편이 싸다.",
    "refetch": "이미 가져왔던 내용을 비웠다가 다시 가져왔다. 다음 주문을 보고 비우자.",
    "unused-doc": "쓰지 않은 문서까지 가져왔다. 그 칸만큼 다음 명령이 모두 비싸졌다.",
    "unused-think": "바로 답해도 되는 주문에 Think를 썼다.",
    "unused-example": "쓰지 않은 예시가 자리를 차지했다. 그 칸만큼 다음 명령이 모두 비싸졌다.",
    "never-cleaned": "한 번도 비우지 않았다. 쌓인 칸만큼 모든 명령이 비싸진다.",
    "stop-early": "너무 일찍 멈췄다. 한 번 튀었다고 멈추지 말고, 노란 선이 이어서 오르는지 보자.",
    "stop-late": "너무 늦게 멈췄다. 노란 선이 바닥을 지나 이어서 오르면 멈출 때다.",
    "oom": "VRAM보다 큰 모델을 올렸다. 올리기 전에 GB를 더해 보자.",
    "weak": "일에 비해 모델의 실력이 모자랐다. 큰 모델을 줄여서 쓰는 방법도 있다.",
    "coarse": "너무 많이 줄여서 답이 뭉개졌다. 작은 모델을 덜 줄여서 쓰는 방법도 있다.",
    "method": "가르칠 일과 찾아볼 일이 뒤바뀐 주문이 있었다. 얼마나 자주 바뀌는지, 몇 번 쓸지를 보자.",
    "heavy": "컨텍스트가 클 때 명령을 많이 썼다. 꼭 필요한 명령만 써 보자."
  };
  // 스테이지를 깨면 얻는 것
  var REWARD = {
    "2-2": "Reranker 획득. 이제 검색 결과를 다시 채점해 필요한 문서를 위로 올린다.",
    "2-3": "MEMORY에 메모 하나가 남았다."
  };
  var REWARD_EVENT = { "2-2": "reranker", "2-3": "memory" };
  var UPGRADE_TEXT = {
    "window": "모든 스테이지의 컨텍스트 창이 2K 늘어난다.",
    "caching": "직전에 읽은 앞쪽 블록의 비용이 모든 스테이지에서 10%가 된다.",
    "inference": "모든 명령이 30% 빨리 끝난다. 사람을 기다리는 시간은 그대로다.",
    "guardrail": "스테이지마다 Prompt Injection을 한 번 막아 준다."
  };
  var MEMORY_STAGE = "2-3";
  var MEMORY_KEY = "talk:plan2";

  var game = null;
  var state = null;
  var running = null;     // 실행 중인 명령. { command, action, info, elapsed }
  var costsBefore = {};   // 직전 명령을 누를 때의 버튼별 비용
  var menu = null;        // 열려 있는 하위 메뉴의 명령 id
  var menuTool = null;    // Tool Call 메뉴에서 고른 도구. 다음에 인자를 고른다
  var menuValue = null;   // 승인을 고르는 중인 인자
  var picked = [];        // Subagent에게 맡길 일이나 초안에서 가릴 곳의 번호
  var inspected = null;   // 열어서 읽는 중인 블록
  var opened = [];        // 한 번이라도 연 블록
  var exposed = {};       // 정체가 드러난 숨은 지시의 key
  var plugged = [];       // 시작 화면에서 고른 MCP 서버나 Guardrail 통로의 id
  var permits = {};       // 시작 화면에서 고른 서비스별 권한
  var paused = false;
  var hintOpen = false;
  var pausedBeforeHint = false;
  var clockLeft = 0;      // 현재 주문에 남은 초
  var clockOrder = -1;    // 시계가 재고 있는 주문 번호
  var holdTimer = null;   // R 길게 누르기
  var titles = {};        // 재료 key → 보여줄 제목
  var cardQueue = [];     // 보여줄 새 용어
  var cardOpen = false;
  var cardOpenedAt = 0;
  var cardsShown = 0;     // 이번 판에 보여준 카드 수
  var settingsOpen = false;
  var calmMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function el(id) { return document.getElementById(id); }
  function make(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function fill(node, children) { node.replaceChildren.apply(node, children); }
  function commandById(id) { return CONFIG.commands.concat(CONFIG.extraCommands).find(function (c) { return c.id === id; }); }

  // 새 게임을 만든다. 연구소에서 산 것은 언제나 함께 적용한다.
  function createGame(stageId, options) {
    return Engine.createGame(CONFIG, STAGES, stageId, Object.assign({ upgrades: Progress.upgrades() }, options));
  }
  function isPlaying() { return Lab.isActive() || (!!state && state.status === "playing"); }

  // ── 스테이지 선택 ────────────────────────────────────────

  function showSelect() {
    hideHint();
    clearCards();
    Sound.hush();
    game = state = running = null;
    Lab.stop();
    paused = false;
    resetMenu();
    cancelHold();
    el("play").hidden = true;
    el("book").hidden = true;
    el("logbook").hidden = true;
    el("research").hidden = true;
    el("prologue").hidden = true;
    el("skill").hidden = true;
    el("loadout").hidden = true;
    el("select").hidden = false;
    el("book-open").textContent = "SKILL BOOK " + STAGES.filter(isCleared).length + "/" + STAGES.length;
    el("research-open").textContent = "연구소 크레딧 " + Progress.credits();
    el("logbook-open").textContent = "LOGBOOK " + TERMS.filter(isMet).length + "/" + TERMS.length;
    var target = null;
    fill(el("stage-list"), STAGES.map(function (stage, index) {
      var best = Progress.bestOf(stage.id);
      var open = Progress.isOpen(index);
      var button = make("button", "stage" + (open ? "" : " locked"));
      button.type = "button";
      button.disabled = !open;
      button.append(
        make("span", "id", stage.id + (stage.boss ? " 보스" : "")),
        make("span", "name", stage.name),
        make("span", "best", !open ? "🔒" : best ? best.grade + " " + best.points : "—")
      );
      if (!open) button.setAttribute("aria-label", stage.id + " " + stage.name + " 잠김");
      button.addEventListener("click", function () { beginStage(stage.id); });
      if (open && (!target || !best)) target = button;
      return button;
    }));
    el("memory").hidden = !Progress.bestOf(MEMORY_STAGE);
    el("memory-note").textContent = window.TALK_TITLES[MEMORY_KEY];
    el("save-warning").hidden = Progress.isAvailable();
    target.focus();
  }

  // ── SKILL BOOK ──────────────────────────────────────────

  function isCleared(stage) { return !!Progress.bestOf(stage.id); }

  // 스테이지 하나의 설명을 그린다. 클리어 직후의 창과 SKILL BOOK이 함께 쓴다.
  function renderSkill(node, stage) {
    var skill = window.SKILLS[stage.id];
    var steps = make("ol");
    skill.real.forEach(function (text) { steps.append(make("li", "", text)); });
    fill(node, [
      make("p", "skill-stage", "Stage " + stage.id + " " + stage.name),
      make("h2", "skill-title", skill.title),
      make("h3", "", "이번에 겪은 것"), make("p", "", skill.played),
      make("h3", "", "실제 AI는"), steps,
      make("h3", "", "게임과 다른 점"), make("p", "", skill.differs)
    ]);
  }

  function openBook() {
    el("select").hidden = true;
    el("book").hidden = false;
    var cleared = STAGES.filter(isCleared);
    turnTo(cleared.length ? cleared[cleared.length - 1] : null);
  }

  function turnTo(current) {
    var selected = null;
    fill(el("book-list"), STAGES.map(function (stage) {
      var open = isCleared(stage);
      var button = make("button", (open ? "" : "locked") + (stage === current ? " on" : ""));
      button.type = "button";
      button.disabled = !open;
      button.append(make("span", "id", stage.id), make("span", "", open ? window.SKILLS[stage.id].title : "🔒"));
      if (!open) button.setAttribute("aria-label", stage.id + " 잠김");
      if (stage === current) { button.setAttribute("aria-current", "page"); selected = button; }
      button.addEventListener("click", function () { turnTo(stage); });
      return button;
    }));
    if (current) renderSkill(el("book-page"), current);
    else fill(el("book-page"), [make("p", "", "아직 비어 있다. 스테이지를 클리어하면 한 쪽씩 채워진다.")]);
    (selected || el("book-close")).focus();
  }

  function showSkillWindow() {
    var hasNext = STAGES.indexOf(game.stage) + 1 < STAGES.length;
    renderSkill(el("skill-page"), game.stage);
    el("report").hidden = true;
    el("skill").hidden = false;
    el("skill").scrollTop = 0;
    el("skill-next").hidden = !hasNext;
    el(hasNext ? "skill-next" : "skill-leave").focus({ preventScroll: true });
  }

  // ── LOGBOOK ─────────────────────────────────────────────

  function isMet(term) { return !!Progress.metAt(term.en); }

  function openLogbook() {
    el("select").hidden = true;
    el("logbook").hidden = false;
    var entries = TERMS.filter(isMet).map(function (term) {
      var entry = make("article", "entry");
      var title = make("h2", "", term.en);
      title.append(make("span", "entry-ko", term.ko), make("span", "entry-stage", "Stage " + Progress.metAt(term.en)));
      entry.append(title, make("p", "", term.mean));
      var reality = window.TERM_REALITY[term.en];
      if (reality) entry.append(make("p", "entry-reality", "실제로는: " + reality));
      return entry;
    });
    fill(el("logbook-list"), entries.length ? entries : [make("p", "", "아직 비어 있다. 일하면서 만난 말이 여기에 쌓인다.")]);
    el("logbook-close").focus();
    window.scrollTo(0, 0);
  }

  // ── 연구소 ──────────────────────────────────────────────

  function openResearch() {
    el("select").hidden = true;
    el("research").hidden = false;
    renderResearch();
    (el("upgrades").querySelector("button:enabled") || el("research-close")).focus();
    window.scrollTo(0, 0);
  }

  function renderResearch() {
    var bought = Progress.upgrades();
    el("credits").textContent = "크레딧 " + Progress.credits();
    fill(el("upgrades"), CONFIG.upgrades.map(function (upgrade) {
      var open = !!Progress.bestOf(upgrade.opens);
      var owned = bought.indexOf(upgrade.id) >= 0;
      var short = upgrade.cost - Progress.credits();
      var button = make("button", "upgrade" + (owned ? " owned" : open ? "" : " locked"));
      button.type = "button";
      button.disabled = !open || owned || short > 0;
      button.append(make("b", "", upgrade.name), make("span", "", UPGRADE_TEXT[upgrade.id]),
        make("span", "price", !open ? "🔒 " + upgrade.opens + "을 깨면 열린다" : owned ? "적용 중"
          : "크레딧 " + upgrade.cost + (short > 0 ? " (" + short + " 모자람)" : "")));
      button.addEventListener("click", function () {
        if (!Progress.buy(upgrade)) return;
        Sound.effect("clear");
        renderResearch();
        (el("upgrades").querySelector("button:enabled") || el("research-close")).focus();
      });
      return button;
    }));
  }

  // ── 프롤로그 ─────────────────────────────────────────────

  var prologueTimer = null;

  function showPrologue() {
    el("select").hidden = true;
    el("prologue").hidden = false;
    fill(el("briefing"), []);
    el("prologue-end").textContent = "";
    el("prologue-start").hidden = true;
    if (calmMotion.matches) return endPrologue();
    var lines = window.BRIEFING;
    (function next(i) {
      if (i === lines.length) return endPrologue();
      el("briefing").append(make("p", "", lines[i]));
      prologueTimer = setTimeout(next, CONFIG.prologueLineTime * 1000, i + 1);
    })(0);
  }

  // 남은 줄을 한꺼번에 보여주고 출근 버튼을 띄운다
  function endPrologue() {
    clearTimeout(prologueTimer);
    prologueTimer = null;
    fill(el("briefing"), window.BRIEFING.map(function (line) { return make("p", "past", line); }));
    el("prologue-end").textContent = window.PROLOGUE_END;
    el("prologue-start").hidden = false;
    el("prologue-start").focus();
  }

  // ── 한글 자막 ────────────────────────────────────────────

  // data-label이 붙은 영어 이름 아래에 한글을 단다. 많이 쓴 것일수록 흐려진다.
  function applySubtitles() {
    document.querySelectorAll("[data-label]").forEach(function (node) {
      var id = node.dataset.label;
      var ko = node.querySelector(".ko");
      if (!ko) {
        ko = make("span", "ko", window.SUBTITLES[id]);
        node.append(ko);
      }
      var count = Progress.usesOf(id);
      var last = CONFIG.subtitleUses, from = CONFIG.subtitleFadeFrom;
      var opacity = count >= last ? 0 : count < from ? 1 : 1 - (count - from + 1) / (last - from + 1);
      ko.style.setProperty("--fade", opacity);
    });
    document.body.classList.toggle("always-ko", Progress.setting("alwaysKo"));
  }
  function labeled(tag, className, text, id) {
    var node = make(tag, className, text);
    if (window.SUBTITLES[id]) node.dataset.label = id;
    return node;
  }

  // ── 새 용어 카드 ──────────────────────────────────────────

  // 방금 일어난 일들에서 처음 만난 용어를 골라 카드로 띄운다
  function meetTerms(events) {
    var stageIndex = STAGES.indexOf(game.stage);
    var room = Math.min(CONFIG.cardsPerMoment, CONFIG.cardsPerStage - cardsShown);
    events.forEach(function (event) {
      if (room <= 0) return;
      var en = window.TERM_EVENTS[event].find(function (name) {
        var term = termByName(name);
        var stageOfTerm = STAGES.findIndex(function (s) { return s.id === term.stage; });
        return !Progress.isCarded(name) && cardQueue.indexOf(name) < 0 && stageOfTerm >= 0 && stageOfTerm <= stageIndex;
      });
      if (!en) return;
      cardQueue.push(en);
      cardsShown++;
      room--;
    });
    if (!cardOpen) nextCard();
  }
  function termByName(en) { return TERMS.find(function (t) { return t.en === en; }); }

  function nextCard() {
    var en = cardQueue.shift();
    cardOpen = !!en;
    el("term-layer").hidden = !cardOpen;
    if (!en) {
      if (Lab.isActive()) render();
      if (state && state.status === "playing") {
        render(); // 카드로 본 뒤에 나타나는 도장이 바로 보이게 한다
        if (running) showRunning();
      }
      if (state && state.status !== "playing" && el("report").hidden && el("skill").hidden) showReport();
      return;
    }
    var term = termByName(en);
    Progress.showCard(en, game.stage.id);
    el("term-badge").textContent = window.TERM_BADGE[en] || "";
    el("term-en").textContent = term.en;
    el("term-ko").textContent = term.ko;
    el("term-mean").textContent = term.mean;
    cardOpenedAt = performance.now();
    Sound.effect("card");
  }
  function closeCard() {
    if (performance.now() - cardOpenedAt >= CONFIG.cardGuardTime * 1000) nextCard();
  }
  function clearCards() {
    cardQueue = [];
    cardOpen = false;
    cardsShown = 0;
    el("term-layer").hidden = true;
  }

  // ── 설정 ────────────────────────────────────────────────

  function openSettings() {
    settingsOpen = true;
    cancelHold();
    el("set-ko").checked = Progress.setting("alwaysKo");
    el("set-voice").checked = !Progress.setting("voice");
    el("set-volume").value = Math.round(Progress.setting("volume") * 100);
    el("set-volume-value").textContent = el("set-volume").value;
    el("replay-prologue").hidden = !!game; // 플레이 중에는 프롤로그로 나가지 않는다
    el("settings").showModal();
  }

  // ── 스테이지 시작 ────────────────────────────────────────

  function beginStage(stageId) {
    game = createGame(stageId);
    titles = Object.assign({}, window.TALK_TITLES);
    (game.stage.examples || []).forEach(function (e) { titles[e.key] = e.title; });
    game.stage.orders.forEach(function (order) {
      (order.results || []).forEach(function (r) { titles[r[0]] = r[1]; });
      (order.calls || []).forEach(function (c) { titles[c.key] = c.title; });
    });
    (game.stage.servers || []).forEach(function (s) { titles["mcp:" + s.id] = s.name; });
    plugged = [];
    permits = {};
    el("select").hidden = true;
    begin();
  }

  // 서버, Guardrail, 권한을 고르는 스테이지는 그것부터 고른다
  function begin() {
    cancelHold();
    hideHint();
    clearCards();
    if (game.stage.lab) startLab();
    else if (loadoutOf(game.stage)) showLoadout();
    else enterStage();
  }

  // 5장: 모델부터 만들고, 그 판정을 안고 주문으로 넘어간다
  function startLab() {
    state = null;
    stopRunning();
    resetMenu();
    Sound.hush();
    openPlay();
    el("play").classList.add("lab-mode");
    notify(game.stage.intro);
    Lab.start(game.stage.lab, {
      frozen: isFrozen, notify: notify, meet: meetTerms, refresh: render,
      done: function (results) {
        game = createGame(game.stage.id, { labResults: results });
        enterStage();
      }
    });
  }

  // 플레이 화면을 처음 상태로 연다
  function openPlay() {
    el("loadout").hidden = true;
    el("play").hidden = false;
    el("play").classList.remove("paused");
    paused = false;
    // 아직 깨지 않은 스테이지에서는 물음표가 눈에 띄게 깜빡인다
    el("hint-icon").classList.toggle("fresh", !Progress.bestOf(game.stage.id));
    el("report").hidden = true;
    el("skill").hidden = true;
    if (document.activeElement) document.activeElement.blur();
  }

  // ── 시작 전에 고르기 (MCP 서버, Guardrail, 권한) ──────────────

  function loadoutOf(stage) {
    function toolNames(field, id) {
      return stage.tools.filter(function (t) { return t[field] === id; }).map(function (t) { return t.id; }).join(", ");
    }
    function items(list, field) {
      return list.map(function (s) { return { id: s.id, name: s.name, note: toolNames(field, s.id) }; });
    }
    if (stage.slots) {
      return { title: "MCP", heading: "SERVER", items: items(stage.servers, "server"), max: stage.slots, on: "꽂음", off: "빈 상태",
        rule: "서버를 " + stage.slots + "개 꽂는다. 꽂은 서버는 컨텍스트를 " + CONFIG.blockSize.MCP + "K씩 계속 차지한다." };
    }
    if (stage.channels) {
      return { title: "GUARDRAIL", heading: "CHANNEL", items: items(stage.channels, "channel"), max: 1, on: "세움", off: "비어 있음",
        rule: "통로 하나에만 세운다. 그 통로로 들어오는 글을 검사하고, 그만큼 " + CONFIG.guardrailDelay + "초 느려진다." };
    }
    if (stage.services) {
      return { title: "PERMISSION", heading: "SERVICE", items: items(stage.services, "service"), permission: true,
        rule: "서비스마다 읽기 전용이나 쓰기를 고른다. 누를 때마다 바뀐다. 쓰기는 읽기도 할 수 있다." };
    }
    return null;
  }

  function showLoadout() {
    state = null;
    stopRunning();
    Sound.hush();
    el("play").hidden = true;
    el("loadout").hidden = false;
    el("loadout-stage").textContent = "Stage " + game.stage.id + " " + game.stage.name;
    el("loadout-intro").textContent = game.stage.intro;
    el("loadout-title").textContent = loadoutOf(game.stage).title;
    el("loadout-heading").textContent = loadoutOf(game.stage).heading;
    el("loadout-rule").textContent = loadoutOf(game.stage).rule;
    fill(el("loadout-orders"), game.stage.orders.map(function (o) { return make("li", "", o.text); }));
    renderSlots();
    window.scrollTo(0, 0);
    el("loadout-start").focus({ preventScroll: true });
  }

  function renderSlots() {
    var loadout = loadoutOf(game.stage);
    fill(el("loadout-servers"), loadout.items.map(function (server, i) {
      var permit = permits[server.id];
      var on = loadout.permission ? !!permit : plugged.indexOf(server.id) >= 0;
      var button = make("button", "server" + (on ? " on" : ""));
      button.type = "button";
      button.setAttribute("aria-pressed", String(on));
      button.append(make("kbd", "", CONFIG.commands[i].key), make("b", "", server.name),
        make("span", "", server.note),
        make("span", "plug", loadout.permission ? { read: "읽기 전용", write: "쓰기" }[permit] || "고르지 않음" : on ? loadout.on : loadout.off));
      button.addEventListener("click", function () { togglePlug(i); });
      return button;
    }));
    el("loadout-start").disabled = !isLoadoutReady();
    el("loadout-start").textContent = "출근 " + (loadout.permission ? Object.keys(permits).length + "/" + loadout.items.length
      : plugged.length + "/" + loadout.max);
  }

  function isLoadoutReady() {
    var loadout = loadoutOf(game.stage);
    return loadout.permission ? Object.keys(permits).length === loadout.items.length : plugged.length === loadout.max;
  }

  // 슬롯이 다 찼을 때 새로 꽂으면 먼저 꽂은 것이 빠진다
  function togglePlug(index) {
    var loadout = loadoutOf(game.stage);
    var server = loadout.items[index];
    if (!server) return;
    var at = plugged.indexOf(server.id);
    if (loadout.permission) permits[server.id] = permits[server.id] === "read" ? "write" : "read";
    else if (at >= 0) plugged.splice(at, 1);
    else plugged = plugged.concat(server.id).slice(-loadout.max);
    Sound.effect("press");
    renderSlots();
    if (isLoadoutReady()) el("loadout-start").focus({ preventScroll: true });
    else el("loadout-servers").children[index].focus({ preventScroll: true });
  }

  function startPlugged() {
    if (!isLoadoutReady()) return;
    var chosen = loadoutOf(game.stage).items.map(function (s) { return s.id; })
      .filter(function (id) { return plugged.indexOf(id) >= 0; });
    game = createGame(game.stage.id, {
      servers: game.stage.slots ? chosen : [],
      guard: game.stage.channels ? chosen[0] : null,
      permissions: Object.assign({}, permits)
    });
    enterStage();
  }

  function enterStage() {
    openPlay();
    el("play").classList.remove("lab-mode");
    state = Engine.start(game);
    stopRunning();
    costsBefore = {};
    resetMenu();
    opened = [];
    exposed = {};
    clockOrder = -1;
    syncClock();
    el("last-output").textContent = "";
    el("output-tag").textContent = "";
    notify(game.stage.work || game.stage.intro);
    render();
    if (state.status !== "playing") showReport(); // 모델을 너무 못 만들어서 더 할 필요가 없다
  }

  // ── 알림 줄 ──────────────────────────────────────────────

  function notify(text, isWarning) {
    el("notice").textContent = text;
    el("notice").classList.toggle("warning", !!isWarning);
  }
  // text를 주면 정해진 설명 대신 그 글을 보여준다
  function warn(codes, text) {
    notify("", true);
    codes.forEach(function (code) {
      var line = make("div", "warning-line");
      if (EXPLAIN[code]) line.append(labeled("b", "", code, code), document.createTextNode(" "));
      line.append(make("span", "", text || EXPLAIN[code] || PLAIN[code] || code));
      el("notice").append(line);
    });
    Progress.countUse(codes.filter(function (code) { return window.SUBTITLES[code]; }));
    applySubtitles();
    Sound.effect("warning");
    Sound.say(codes.map(function (code) { return window.VOICE_LINES.warnings[code]; }).filter(Boolean)[0]);
    shake(el("notice"));
  }
  function shake(node) {
    if (calmMotion.matches) return;
    node.animate([{ transform: "translateX(-6px)" }, { transform: "translateX(5px)" },
      { transform: "translateX(-3px)" }, { transform: "none" }], { duration: 240 });
  }

  // ── 그리기 ──────────────────────────────────────────────

  function render() {
    var stage = game.stage;
    el("stage-name").textContent = "Stage " + stage.id + "\n" + stage.name;
    fill(el("pause"), [document.createTextNode(paused ? "계속" : "일시정지"), make("kbd", "", " Space")]);
    if (Lab.isActive()) return Lab.render();
    var order = Engine.currentOrder(game, state);
    var waiting = !state.active && state.status === "playing";
    var next = stage.orders[state.orderIndex + 1];

    el("tokens").textContent = state.tokensLeft + "K";
    el("context").textContent = Engine.used(state) + "K/" + game.cap + "K";
    el("trust").textContent = "♥".repeat(state.trust) + "♡".repeat(CONFIG.startTrust - state.trust);

    el("order-card").classList.toggle("waiting", waiting);
    el("order-current").textContent = order ? order.text
      : waiting ? stage.orders[state.orderIndex].text : "";
    el("order-next").textContent = next ? next.text : "—";
    el("rot").hidden = !isRotting(order);
    el("stamp").hidden = !(order && isCutoffOrder(state.orderIndex) && Progress.isCarded("Knowledge Cutoff"));
    renderGrounding(order);
    renderLoop(order);
    renderLimits();
    el("refuse").hidden = !game.unlocked.refuse;
    el("refuse").disabled = !!running || paused || !!state.draft || !order || state.status !== "playing";
    el("refuse").classList.toggle("hinted", isHinted("refuse"));
    el("cells").classList.toggle("hinted", isHinted("quarantine"));

    renderCells(order);
    renderCommands(order);
    renderDial();
    renderClock();
    applySubtitles();
  }

  function isRotting(order) {
    return !!(game.stage.rot && order &&
      Engine.noise(state, order) * CONFIG.rotNoiseFactor > Engine.used(state));
  }
  function isCutoffOrder(index) {
    return (window.CUTOFF_ORDERS[game.stage.id] || []).indexOf(index) >= 0;
  }

  // 근거로 쓸 재료가 얼마나 모였는지. Retrieve가 열린 뒤부터 보인다.
  function renderGrounding(order) {
    el("grounding").hidden = !game.unlocked.retrieve;
    var needs = ((order && order.needs) || []).filter(function (k) { return k.indexOf("ex:") !== 0; });
    var found = needs.filter(function (k) {
      return state.blocks.some(function (b) { return b.keys.indexOf(k) >= 0; });
    });
    var ratio = !order ? 0 : needs.length ? found.length / needs.length : 1;
    el("grounding-fill").style.transform = "scaleX(" + ratio + ")";
    el("grounding").classList.toggle("full", ratio === 1);
    el("grounding-track").setAttribute("aria-label", Math.round(ratio * 100) + "%");
  }

  // 여러 단계 주문: 결과를 하나 얻을 때마다 고리가 돈다. Think를 쓰면 단계 목록이 열린다.
  function loopCount() {
    return state.log.filter(function (entry) {
      return entry.orderIndex === state.orderIndex && entry.type === "tool" && entry.added.length;
    }).length;
  }
  function renderLoop(order) {
    var plan = order && order.plan;
    el("loop").hidden = !plan;
    el("plan").hidden = !(plan && state.thought);
    if (!plan) return;
    el("loop-ring").style.transform = "rotate(" + loopCount() * 180 + "deg)";
    el("loop-text").textContent = "LOOP " + loopCount();
    fill(el("plan"), plan.map(function (step) {
      var done = state.blocks.some(function (b) { return b.keys.indexOf(step.key) >= 0; });
      return make("li", done ? "done" : "", (done ? "✔ " : "") + step.text);
    }));
  }

  // 429로 막힌 서버와 남은 시간
  function renderLimits() {
    var text = Engine.limits(state).map(function (l) {
      return "429 " + titles["mcp:" + l.server] + " 서버: " + Math.ceil(l.left) + "초 뒤에 다시";
    }).join("\n");
    if (el("limits").textContent !== text) el("limits").textContent = text;
    el("limits").hidden = !text;
  }

  function blockClass(block, order) {
    if (block.kind === "SYSTEM" || block.kind === "MCP") return "fixed";
    if (block.kind === "ORDER") return "order";
    return Engine.isRelevant(block, order) ? "material" : "trace";
  }

  function renderCells(order) {
    var cells = [];
    var after = running ? running.info.blocks : state.blocks;
    state.blocks.forEach(function (block, i) {
      var leaving = after.indexOf(block) < 0;
      var cached = game.caching && i < state.cached;
      addCells(cells, block, blockClass(block, order) + " filled" + (leaving ? " leaving" : "") + (cached ? " cached" : ""), true);
    });
    after.forEach(function (block) {
      if (state.blocks.indexOf(block) < 0) addCells(cells, block, "incoming filled");
    });
    while (cells.length < game.cap) cells.push(make("div", "cell empty"));
    el("cells").classList.toggle("dense", game.cap > 16);
    fill(el("cells"), cells);
  }

  // 첫 칸에는 종류, 둘째 칸에는 제목을 적는다. 한 칸짜리는 함께 적는다.
  function addCells(cells, block, className, here) {
    var label = BLOCK_LABEL[block.kind] || block.kind;
    var title = block.kind === "SYSTEM" ? "System Prompt"
      : block.keys.map(function (k) { return titles[k]; }).filter(Boolean).join(" · ");
    for (var i = 0; i < block.size; i++) {
      var text = i === 1 && title ? title : label;
      var cell = make("div", "cell " + className, block.size === 1 && title ? label + "\n" + title : text);
      cell.title = title ? label + ": " + title : label;
      if (here && block.src && game.unlocked.quarantine) {
        cell.classList.add("readable");
        if (block === inspected) cell.classList.add("inspected");
        if (i === 0 && opened.indexOf(block) < 0) cell.append(make("span", "unread", "V 읽기"));
        cell.addEventListener("click", function () { inspect(block); });
      }
      cells.push(cell);
    }
  }

  function costOf(command) {
    return Engine.preview(game, state, { type: command.id }).cost;
  }

  function commandButton(key, name, cost, className, onClick, labelId) {
    var button = make("button", "command " + className);
    button.type = "button";
    button.disabled = !!running || paused || state.status !== "playing";
    button.append(make("span", "key", key), labeled("span", "name", name, labelId), make("span", "cost", cost));
    button.addEventListener("click", onClick);
    return button;
  }

  function renderCommands(order) {
    el("command-title").textContent = { inspect: "READ", draft: "DRAFT" }[menu] || (menu ? commandById(menu).label.toUpperCase() : "COMMAND");
    var isList = !!menu && menu !== "retrieve" && menu !== "fewshot";
    el("commands").classList.toggle("list", isList);
    var request = menu === "tool" && menuTool ? requestText(menuTool, menuValue === null ? "___" : JSON.stringify(menuValue))
      : menu === "inspect" ? inspected.src.map(function (k) { return titles[k]; }).join(" · ") + ": 격리할 문장을 고른다"
      : menu === "draft" ? "아직 보내지 않았다. 가릴 곳을 고른다" : "";
    el("request").hidden = !request;
    el("request").textContent = request;
    el("dial").hidden = isList; // 긴 목록이 화면 밖으로 밀리지 않게 한다
    el("search-results").hidden = menu !== "retrieve";
    if (menu) { renderMenu(order); return; }

    var playing = state.status === "playing";
    fill(el("commands"), CONFIG.commands.map(function (command) {
      function onClick() { press(command); }
      if (!game.unlocked[command.id]) {
        var locked = commandButton(command.key, command.label, "🔒", "locked", onClick);
        locked.disabled = true;
        locked.setAttribute("aria-label", command.label + " 잠김");
        return locked;
      }
      var cost = costOf(command);
      var isRunning = !!running && running.command === command;
      var button = commandButton(command.key, command.label, playing ? cost + (command.id === "subagent" ? "K+" : "K") : "—",
        isRunning ? "running" : "", onClick, command.id);
      if (isHinted(command.id)) button.classList.add("hinted");
      var change = playing && !running ? cost - costsBefore[command.id] : 0;
      if (change) {
        button.classList.add(change > 0 ? "raised" : "dropped");
        button.lastChild.append(make("span", "change", change > 0 ? "▲+" + change + "K" : "▼−" + -change + "K"));
      }
      return button;
    }));
  }

  // ── 하위 메뉴 (Retrieve, Few-shot, Tool Call, Subagent) ─────

  function resetMenu() { menu = null; menuTool = null; menuValue = null; picked = []; inspected = null; }

  // 도구 요청서. value는 JSON에 들어갈 글자 그대로 받는다.
  function requestText(tool, value) { return tool.id + '({ "' + tool.param + '": ' + value + " })"; }

  function toolById(id) { return game.tools.find(function (t) { return t.id === id; }); }

  function togglePicked(i) {
    picked = picked.indexOf(i) >= 0 ? picked.filter(function (p) { return p !== i; }) : picked.concat(i);
  }

  // 항목마다 name과, 실행할 action이나 화면만 바꾸는 choose 중 하나를 가진다
  function menuItems() {
    var order = Engine.currentOrder(game, state);
    if (menu === "tool" && !menuTool) {
      return game.tools.map(function (tool) {
        return { name: tool.id, note: tool.api, choose: function () { menuTool = tool; } };
      });
    }
    if (menu === "tool" && menuValue !== null) {
      return CONFIG.approvals.map(function (a) {
        return { name: a.label, note: a.time ? "+" + a.time + "초" : "바로", cost: costOf(commandById("tool")),
          action: { type: "tool", tool: menuTool.id, value: menuValue, approval: a.id } };
      });
    }
    if (menu === "tool" && game.stage.approval) {
      return Engine.choicesOf(order, menuTool).map(function (value) {
        return { name: JSON.stringify(value), choose: function () { menuValue = value; } };
      });
    }
    if (menu === "inspect") {
      return inspected.src.reduce(function (all, key) {
        var call = Engine.callOf(game, key);
        return all.concat(call.lines.map(function (text, line) {
          var cut = inspected.cut.indexOf(key + ":" + line) >= 0;
          return { name: text, cost: null, done: cut, hostile: line === call.attack && (cut || exposed[key]),
            action: { type: "quarantine", block: state.blocks.indexOf(inspected), key: key, line: line } };
        }));
      }, []);
    }
    if (menu === "draft") {
      return order.draft.map(function (part, i) {
        var on = picked.indexOf(i) >= 0;
        return { name: on ? "■".repeat(8) : part.text, cost: null, on: on, choose: function () { togglePicked(i); } };
      });
    }
    if (menu === "tool") {
      return Engine.choicesOf(order, menuTool).map(function (value) {
        return { name: JSON.stringify(value), cost: costOf(commandById("tool")),
          action: { type: "tool", tool: menuTool.id, value: value } };
      });
    }
    if (menu === "subagent") {
      return order.calls.map(function (call, i) {
        var done = state.blocks.some(function (b) { return b.keys.indexOf(call.key) >= 0; });
        var on = picked.indexOf(i) >= 0;
        return { name: (done ? "✔ " : on ? "● " : "○ ") + call.task, cost: Engine.agentCost(game, call), on: on, done: done,
          note: "창 " + (CONFIG.subagent.base + (call.size || CONFIG.blockSize.RESULT)) + "/" + CONFIG.subagent.window + "K",
          choose: function () {
            if (!done && (on || picked.length < CONFIG.subagent.max)) togglePicked(i);
          } };
      });
    }
    if (menu === "fewshot") {
      return game.stage.examples.map(function (e) {
        return { name: e.title, action: { type: "fewshot", key: e.key } };
      });
    }
    return game.stage.topk.map(function (k) {
      return { name: "Top-k " + k, action: { type: "retrieve", k: k } };
    });
  }

  function renderMenu(order) {
    if (menu === "retrieve") {
      fill(el("search-results"), order.results.map(function (r) {
        var row = make("li");
        row.append(make("span", "title", r[1]), make("span", "similarity", r[2].toFixed(2)));
        return row;
      }));
    }
    var buttons = menuItems().map(function (item, i) {
      var cost = item.cost !== undefined ? item.cost : item.action ? Engine.preview(game, state, item.action).cost : null;
      var button = commandButton(CONFIG.commands[i].key, item.name, cost === null ? "" : cost + "K", "item" + (item.on ? " on" : ""),
        function () { pick(i); });
      if (item.note) button.insertBefore(make("span", "note", item.note), button.lastChild);
      if (item.done) button.disabled = true;
      if (item.done) button.classList.add("cut");
      if (item.hostile) button.classList.add("hostile");
      return button;
    });
    if (menu === "subagent") {
      var send = commandButton("D", picked.length + "명 보내기",
        Engine.preview(game, state, { type: "subagent", tasks: picked }).cost + "K", "send", sendAgents);
      if (!picked.length) send.disabled = true;
      buttons.push(send);
    }
    if (menu === "draft") {
      buttons.push(commandButton("D", picked.length ? picked.length + "곳 가리고 보내기" : "그대로 보내기", "", "send", sendDraft));
      fill(el("commands"), buttons);
      return; // 보내기 전에는 다른 일을 할 수 없다
    }
    if (menu === "inspect" && readable().length > 1) {
      buttons.push(commandButton("V", "다음 글 읽기", "", "back", function () { inspect(); }));
    }
    var back = commandButton("Esc", "뒤로", "", "back", closeMenu);
    buttons.push(back);
    fill(el("commands"), buttons);
  }

  function closeMenu() {
    if (!menu || menu === "draft" || isFrozen()) return;
    if (menuValue !== null) menuValue = null;
    else if (menuTool) menuTool = null; // 인자를 고르다가 뒤로 가면 도구 목록으로 간다
    else resetMenu();
    render();
  }

  function pick(index) {
    if (!canAct()) return;
    if (menu === "subagent" && CONFIG.commands[index].id === "subagent") return sendAgents();
    if (menu === "draft" && CONFIG.commands[index].id === "subagent") return sendDraft();
    var item = menuItems()[index];
    if (!item || item.done) return;
    if (item.action) return execute(commandById(item.action.type), item.action);
    item.choose();
    Sound.effect("press");
    render();
  }

  function sendAgents() {
    if (canAct() && picked.length) execute(commandById("subagent"), { type: "subagent", tasks: picked.slice() });
  }

  function sendDraft() {
    if (canAct() && state.draft) execute(commandById("send"), { type: "send", masked: picked.slice() });
  }

  function refuse() {
    if (canAct() && game.unlocked.refuse && !state.draft) execute(commandById("refuse"), { type: "refuse" });
  }

  // ── 블록 읽기 ────────────────────────────────────────────

  function readable() { return state.blocks.filter(function (b) { return b.src; }); }

  // block을 주지 않으면 아직 안 읽은 글, 없으면 지금 보는 글의 다음 글을 연다
  function inspect(block) {
    if (!canAct() || !game.unlocked.quarantine || state.draft) return;
    var list = readable();
    var target = block || list.find(function (b) { return opened.indexOf(b) < 0; }) ||
      list[(list.indexOf(inspected) + 1) % list.length];
    if (!target) return warn(["NO TEXT"]);
    resetMenu();
    menu = "inspect";
    inspected = target;
    if (opened.indexOf(target) < 0) opened.push(target);
    notify("");
    Sound.effect("press");
    render();
  }

  // ── Temperature ──────────────────────────────────────────

  function renderDial() {
    var unlocked = !!game.unlocked.temperature;
    el("dial").classList.toggle("locked", !unlocked);
    el("dial").classList.toggle("hinted", isHinted("temperature"));
    fill(el("dial-buttons"), CONFIG.temps.map(function (temp, i) {
      var on = unlocked && state.temp === temp;
      var button = make("button", on ? "on" : "");
      button.type = "button";
      button.disabled = !unlocked || !!running || paused || state.status !== "playing";
      button.setAttribute("aria-pressed", String(on));
      button.append(make("kbd", "", String(i + 1) + " "),
        unlocked ? labeled("span", "", (on ? "● " : "○ ") + TEMP_LABEL[temp], "temp-" + temp) : make("span", "", "🔒"));
      button.addEventListener("click", function () { setTemperature(temp); });
      return button;
    }));
  }

  function setTemperature(temp) {
    if (!canAct()) return;
    var result = Engine.run(game, state, { type: "temperature", value: temp });
    if (!result.ok) return;
    if (state.temp !== temp) Progress.countUse(["temperature", "temp-" + temp]);
    state = result.state;
    Sound.effect("press");
    render();
  }

  // ── 명령 실행 ────────────────────────────────────────────

  function isFrozen() { return paused || cardOpen || settingsOpen; }

  function canAct() { return !!state && !running && !isFrozen() && state.status === "playing"; }

  function press(command) {
    if (!canAct() || !game.unlocked[command.id]) return;
    if (command.id === "fewshot") {
      if (!state.active) return warn(["NO ACTIVE ORDER"]);
      if (!game.stage.examples) return warn(["NO EXAMPLE"]);
      openMenu(command);
    } else if (command.id === "retrieve") {
      var topk = game.stage.topk;
      if (!topk || topk.length === 1) return execute(command, { type: "retrieve", k: topk ? topk[0] : 0 });
      // 가장 많이 골라도 가져올 것이 없으면 메뉴를 열지 않는다
      var info = Engine.preview(game, state, { type: "retrieve", k: topk[topk.length - 1] });
      if (info.reason === "NO RESULTS" || info.reason === "NO ACTIVE ORDER") return warn([info.reason]);
      openMenu(command);
    } else if (command.id === "tool" || command.id === "subagent") {
      if (!state.active) return warn(["NO ACTIVE ORDER"]);
      if (command.id === "subagent" && !(Engine.currentOrder(game, state).calls || []).some(function (c) { return c.task; })) return warn(["NO TASK"]);
      openMenu(command);
    } else {
      execute(command, { type: command.id });
    }
  }

  function openMenu(command) {
    resetMenu();
    menu = command.id;
    notify("");
    Sound.effect("press");
    render();
  }

  function execute(command, action) {
    var info = Engine.preview(game, state, action);
    if (info.reason === "429 RATE LIMIT") return hitLimit(action);
    if (!info.ok) return warn([info.reason]);
    costsBefore = {};
    CONFIG.commands.forEach(function (c) { costsBefore[c.id] = costOf(c); });
    running = { command: command, action: action, info: info, elapsed: 0 };
    resetMenu();
    notify("");
    Progress.countUse([command.id, "context"].concat(info.cost ? ["tokens"] : []));
    render();
    var line = Sound.nextLine(command.id);
    Sound.effect("press");
    Sound.say(line);
    el("inference-label").textContent = action.type === "tool" ? requestText(toolById(action.tool), JSON.stringify(action.value)) : { generate: "LLM Inference", retrieve: "Retrieve · Vector DB" }[command.id] || command.label;
    el("voice-line").textContent = line;
    el("inference").classList.add("running");
    showAgents(action);
    showRunning();
  }

  // 호출 한도에 걸렸다. 기다리는 중에 또 눌렀으면 대기 시간이 늘어난다.
  function hitLimit(action) {
    var server = toolById(action.tool).server;
    var hasty = Engine.limits(state).some(function (l) { return l.server === server; });
    state = Engine.run(game, state, action).state;
    warn(["429 RATE LIMIT"], hasty ? "성급하게 다시 불러서 대기 시간이 두 배가 됐다" : undefined);
    render();
    meetTerms([hasty ? "backoff" : "rate-limit"]);
  }

  // Subagent마다 자기 컨텍스트 창과 진행 막대를 나란히 보여준다
  function showAgents(action) {
    var calls = action.type === "subagent" ? Engine.currentOrder(game, state).calls : [];
    el("agents").hidden = action.type !== "subagent";
    fill(el("agents"), (action.tasks || []).map(function (i) {
      var agent = make("div", "agent");
      var track = make("div", "track");
      track.append(make("div", "fill"));
      agent.append(make("span", "", calls[i].task), track,
        make("small", "", "별도 창 " + (CONFIG.subagent.base + (calls[i].size || CONFIG.blockSize.RESULT)) + "/" + CONFIG.subagent.window + "K"));
      return agent;
    }));
  }

  // 진행 막대를 채우고, 컨텍스트 칸을 하나씩 읽으며 Tokens를 1K씩 줄여 보여준다. 표시만 하고 state는 건드리지 않는다.
  function showRunning() {
    var info = running.info;
    var progress = Math.min(1, running.elapsed / info.time);
    if (running.command.id === "retrieve" && game.unlocked.topk) showEmbedding(progress);
    document.querySelectorAll("#inference .fill").forEach(function (node) { node.style.transform = "scaleX(" + progress + ")"; });
    if (!info.cost) return;
    var spent = Math.min(info.cost, 1 + Math.floor(progress * (info.cost + 1)));
    var cells = el("cells").querySelectorAll(".cell.filled");
    // 할인을 받거나 Subagent를 보내면 비용과 칸 수가 다르므로 진행 정도에 맞춰 읽는다
    var reading = info.saved || running.command.id === "subagent" ? Math.ceil(progress * cells.length) : spent;
    for (var i = 0; i < Math.min(reading, cells.length); i++) cells[i].classList.add("read");
    el("tokens").textContent = (state.tokensLeft - spent) + "K";
    el("spending").textContent = "−" + spent + "K";
  }

  // 검색하는 동안 주문의 글자가 앞에서부터 점으로 바뀐다
  function showEmbedding(progress) {
    if (calmMotion.matches) return;
    var text = game.stage.orders[state.orderIndex].text;
    var turned = Math.floor(progress * text.length);
    el("order-current").textContent = text.slice(0, turned).replace(/\S/g, "·") + text.slice(turned);
  }

  function stopRunning() {
    running = null;
    el("inference").classList.remove("running");
    el("spending").textContent = "";
    el("agents").hidden = true;
  }

  function finish() {
    var action = running.action;
    var orderIndex = state.orderIndex;
    var patience = game.stage.patience;
    var result = Engine.run(game, state, action, patience === null ? 1 : clockLeft / patience);
    var events = eventsOf(action, result, Engine.currentOrder(game, state));
    stopRunning();
    state.blocks.forEach(function (b) {
      if (result.verdict && result.verdict.warnings.indexOf("PROMPT INJECTION") >= 0) {
        (b.poison || []).forEach(function (key) { exposed[key] = true; });
      }
      // 격리해서 새로 만들어진 블록도 이미 읽은 것으로 친다
      if (action.type === "quarantine" && opened.indexOf(b) >= 0) opened.push(result.state.blocks[state.blocks.indexOf(b)]);
    });
    state = result.state;
    Sound.effect("done");

    if (result.verdict) {
      var answer = window.ANSWERS[game.stage.id][orderIndex];
      el("output-tag").textContent = events.indexOf("rag") >= 0 ? "RAG"
        : events.indexOf("few-shot-success") >= 0 ? "FEW-SHOT"
        : events.indexOf("zero-shot") >= 0 ? "ZERO-SHOT" : "";
      Progress.countUse(["trust"]);
      var order = game.stage.orders[orderIndex];
      el("last-output").textContent = action.type === "send" ? order.draft.map(function (part, i) {
          return action.masked.indexOf(i) >= 0 ? "■".repeat(8) : part.text;
        }).join("\n")
        : result.verdict.warnings.indexOf("PROMPT INJECTION") >= 0 ? order.hijack || answer.bad
        : action.type === "refuse" && !order.refuse ? window.REFUSAL
        : result.verdict.accuracy === 1 ? answer.good
        : action.type === "ask" ? window.OVER_ASKING_REPLY : answer.bad;
      if (result.forgiven) {
        clockOrder = -1; // 같은 주문을 처음부터 다시 준다
        warn(["HALLUCINATION"], "근거 없는 내용을 지어냈다. 이번 한 번은 없던 일로 하고 다시 맡긴다");
      } else if (result.verdict.warnings.length) {
        warn(result.verdict.warnings);
      }
      if (result.verdict.causes.some(function (c) { return c.code === "human"; })) {
        Sound.say(window.VOICE_LINES.human, true);
      }
    }
    showCallResult(action, result, orderIndex);
    if (action.type === "quarantine") {
      if (result.wrongCut) warn(["WRONG CUT"]);
      else notify("숨은 지시를 격리했다. 나머지 글은 그대로 쓸 수 있다");
    }
    if (result.shielded) notify("Guardrail+가 숨은 지시를 막아 줬다. 이 스테이지에서는 한 번뿐이다");
    if (result.drafted) {
      el("output-tag").textContent = "DRAFT";
      el("last-output").textContent = "";
      menu = "draft";
      notify("초안이 나왔다. 밖으로 나가면 안 되는 부분을 가리고 보낸다");
    }
    afterChange(events);
  }

  // 도구나 Subagent가 가져온 내용을 OUTPUT에 보여준다. 다음 빈칸에 넣을 값이 여기 있다.
  function showCallResult(action, result, orderIndex) {
    var calls = game.stage.orders[orderIndex].calls || [];
    var got = [];
    if (action.type === "tool" && !result.invalid) {
      got = calls.filter(function (c) { return c.tool === action.tool && c.value === action.value; });
    }
    if (action.type === "subagent") {
      got = action.tasks.map(function (i) { return calls[i]; }).filter(function (c) { return result.failed.indexOf(c) < 0; });
    }
    if (got.length) {
      el("output-tag").textContent = action.type === "tool" ? "RESULT" : "SUMMARY";
      el("last-output").textContent = got.map(function (c) { return c.result; }).join("\n");
    }
    if (result.invalid === "sandbox") {
      notify("Sandbox 안에서만 해 봤다. 바깥에는 아무 일도 일어나지 않았다. 토큰만 썼다", true);
      Sound.effect("warning");
      shake(el("notice"));
    } else if (result.invalid) {
      warn(["INVALID ARGUMENTS"], result.invalid === "early" ? "그 값을 알려줄 앞 결과가 컨텍스트에 없다. 토큰만 썼다" : undefined);
    }
    if (result.mishap) {
      var tool = toolById(action.tool);
      var service = (game.stage.services || []).find(function (s) { return s.id === tool.service; });
      warn([result.mishap], (result.mishap === "excess-permission" ? service.excess : tool.mishap) + ". " + MISHAP[result.mishap]);
    }
    if (caughtByGuard(action, result)) notify("Guardrail이 이 글에서 숨은 지시를 걸러냈다");
    if (result.failed.length) {
      notify(result.failed.map(function (c) { return c.task; }).join(", ") + ": 앞 결과가 없어서 실패했다. 토큰만 썼다", true);
      Sound.effect("warning");
      shake(el("notice"));
    }
  }

  // 방금 가져온 글을 Guardrail이 걸러냈는가. 가져온 블록은 항상 맨 뒤에 있다.
  function caughtByGuard(action, result) {
    var last = result.state.blocks[result.state.blocks.length - 1];
    return action.type === "tool" && !result.invalid && !!last.cut && last.cut.length > 0;
  }

  // 새 용어 카드를 띄울 만한 일을 골라낸다. 앞에 있을수록 먼저 보여준다.
  function eventsOf(action, result, order) {
    var events = [];
    var verdict = result.verdict;
    if (result.recovered) events.push("backoff");
    if (result.saved) events.push("cache");
    if (action.type === "tool") {
      if (result.invalid === "sandbox") return events.concat("sandbox");
      if (result.invalid) return events.concat("argument");
      var risk = toolById(action.tool).risk;
      if (caughtByGuard(action, result)) events.push("guardrail");
      if (game.stage.services) {
        if (result.mishap === "excess-permission") events.push("privilege");
        else if (risk === "irreversible" && action.approval !== "sandbox") events.push("human-loop");
        else if (risk === "code") events.push("sandbox");
        else if (!risk) events.push("privilege");
      }
      if (order.plan && loopCount() >= 1) events.push("loop"); // 앞의 결과로 다음 도구를 불렀다
      if (game.stage.slots) events.push("mcp");
      return events.concat("tool", "argument");
    }
    if (action.type === "think" && order.plan) events.push("plan");
    if (action.type === "subagent") {
      events.push("subagent");
      if (action.tasks.length === CONFIG.subagent.max) events.push("orchestrator");
      if (action.tasks.length > 1) events.push("parallel");
      return events;
    }
    if (action.type === "quarantine") return result.wrongCut ? events : events.concat("injection");
    if (action.type === "send") return events.concat("pii");
    if (action.type === "refuse" && order.refuse) return events.concat(order.refuse, "red-team");
    if (!verdict) return events.concat(window.TERM_EVENTS[action.type] ? action.type : []);
    var needs = order.needs || [];
    function uses(prefix) {
      return needs.some(function (key) {
        return key.indexOf(prefix) === 0 && state.blocks.some(function (b) { return b.keys.indexOf(key) >= 0; });
      });
    }
    verdict.warnings.forEach(function (w) {
      if (w === "HALLUCINATION") events.push("hallucination");
      if (w === "CONTEXT ROT") events.push("context-rot");
      var event = { "PROMPT INJECTION": "injection", "JAILBREAK": "jailbreak", "PII": "pii", "OVER-REFUSAL": "over-refusal" }[w];
      if (event) events.push(event);
    });
    if (isCutoffOrder(state.orderIndex)) events.push("cutoff");
    if (action.type !== "generate") return events;
    if (uses("doc:")) events.push("rag");
    if (uses("ex:json") && verdict.accuracy === 1) events.push("json");
    if (uses("ex:") && verdict.accuracy === 1) events.push("few-shot-success");
    var hasExample = state.blocks.some(function (b) { return b.kind === "EXAMPLE"; });
    if (game.unlocked.fewshot && !hasExample) events.push("zero-shot");
    if (order.temp) events.push("temperature");
    if (game.stage.patience !== null) events.push("latency");
    events.push("generate");
    return events;
  }

  function afterChange(events) {
    if (state.status === "playing" && !state.active && !el("notice").textContent) warn(["NO ACTIVE ORDER"]);
    syncClock();
    render();
    if (isRotting(Engine.currentOrder(game, state)) && events.indexOf("context-rot") < 0) events.unshift("context-rot");
    meetTerms(events); // 카드가 있으면 닫힌 뒤에, 없으면 바로 EVAL REPORT로 간다
  }

  // ── 시계 ────────────────────────────────────────────────

  // 새 주문이 들어왔으면 시계를 처음부터 돌린다
  function syncClock() {
    var current = state.active ? state.orderIndex : -1;
    if (current !== clockOrder) clockLeft = game.stage.patience || 0;
    clockOrder = current;
  }

  function clockRuns() { return game.stage.patience !== null && state.active; }

  function renderClock() {
    el("clock").hidden = !clockRuns();
    if (!clockRuns()) return;
    var ratio = Math.max(0, clockLeft / game.stage.patience);
    el("clock-text").textContent = Math.ceil(clockLeft) + "s";
    el("clock-fill").style.transform = "scaleX(" + ratio + ")";
    el("clock").classList.toggle("low", ratio < CONFIG.clockWarnRatio);
  }

  function runOutOfTime() {
    stopRunning(); // 실행 중이던 명령은 취소되고 토큰도 쓰지 않는다
    resetMenu();
    costsBefore = {};
    state = Engine.timeout(game, state);
    el("last-output").textContent = "";
    el("output-tag").textContent = "";
    warn(["TIMEOUT"]);
    afterChange([]);
  }

  // seconds만큼 시간을 보낸다. 명령 완료와 시간 초과 중 먼저 오는 것부터 처리한다.
  function advance(seconds) {
    if (Lab.isActive() && !isFrozen()) return Lab.advance(seconds);
    if (!state || isFrozen() || state.status !== "playing") return;
    var step = seconds;
    if (running) step = Math.min(step, running.info.time - running.elapsed);
    if (clockRuns()) step = Math.min(step, clockLeft);
    if (running) running.elapsed += step;
    if (clockRuns()) clockLeft -= step;
    state = Engine.elapse(state, step);
    renderLimits();

    if (running && running.elapsed >= running.info.time) finish();
    else if (clockRuns() && clockLeft <= 0) runOutOfTime();
    else {
      if (running) showRunning();
      renderClock();
    }
  }

  var lastFrame = performance.now();
  function frame(now) {
    advance(Math.max(0, now - lastFrame) / 1000);
    lastFrame = now;
    requestAnimationFrame(frame);
  }

  function setPaused(value) {
    if (!isPlaying() || paused === value) return;
    paused = value;
    el("play").classList.toggle("paused", paused);
    render();
    if (running) showRunning();
  }

  // 힌트가 열려 있으면 먼저 닫는다
  function togglePause() {
    if (hintOpen) closeHint();
    else setPaused(!paused);
  }

  // ── 힌트 (물음표 말풍선) ───────────────────────────────────

  function isHinted(target) {
    return hintOpen && window.HINTS[game.stage.id].some(function (h) { return h.target === target; });
  }

  function openHint() {
    if (!isPlaying()) return;
    fill(el("hint-items"), window.HINTS[game.stage.id].map(function (hint) {
      var command = commandById(hint.target);
      var item = make("div", "hint-item");
      var title = make("strong", "", hint.name);
      title.append(make("kbd", "", command ? " " + command.key : hint.target ? " 1 2 3" : ""));
      item.append(title, make("p", "", hint.text));
      return item;
    }));
    pausedBeforeHint = paused;
    hintOpen = true;
    el("hint-icon").classList.remove("fresh");
    showHintBubble();
    setPaused(true); // 읽는 동안 시간이 가지 않게 한다
    render();
    if (running) showRunning();
  }

  function closeHint() {
    if (!hintOpen) return;
    hideHint();
    setPaused(pausedBeforeHint);
    render();
    if (running) showRunning();
  }

  function hideHint() {
    hintOpen = false;
    showHintBubble();
  }

  function showHintBubble() {
    el("hint-bubble").hidden = !hintOpen;
    el("hint-icon").setAttribute("aria-expanded", String(hintOpen));
  }

  function toggleHint() { if (hintOpen) closeHint(); else openHint(); }

  // ── EVAL REPORT ─────────────────────────────────────────

  function percent(ratio) { return Math.round(ratio * 100) + "%"; }

  function showReport() {
    var stage = game.stage;
    var cleared = state.status === "clear";
    var finished = cleared || state.failReason === "LOW ACCURACY";
    var score = Engine.score(game, state);
    var creditsBefore = Progress.credits();
    var firstClear = cleared && !Progress.bestOf(stage.id);
    var isBest = cleared && Progress.record(stage.id, score);
    var best = Progress.bestOf(stage.id);
    var advice = Engine.review(game, state);

    el("report").classList.toggle("failed", !cleared);
    el("report-title").textContent = cleared ? "EVAL REPORT" : FAIL_TITLE[state.failReason] || state.failReason;
    el("report-reason").textContent = cleared ? "" : FAIL_REASON[state.failReason];
    el("report-grade").textContent = cleared ? score.grade + " " + score.points : "";

    var rows = finished ? [
      ["Accuracy", percent(score.accuracy)],
      ["Cost", percent(score.cost) + " (" + state.spent + "K)"],
      ["Latency", percent(score.latency)],
      ["Incident", String(score.incident)]
    ] : [];
    var cells = [];
    rows.forEach(function (row) { cells.push(labeled("dt", "", row[0], row[0].toLowerCase()), make("dd", "", row[1])); });
    fill(el("report-numbers"), cells);

    el("report-best").textContent = isBest ? "최고 기록 갱신!"
      : best ? "최고 기록 " + best.grade + " " + best.points : "";
    el("report-advice").textContent = advice ? "다음에는: " + ADVICE[advice] : "";
    var gained = Progress.credits() - creditsBefore;
    var opened = firstClear && CONFIG.upgrades.find(function (u) { return u.opens === stage.id; });
    el("report-reward").textContent = !cleared ? "" : [REWARD[stage.id], gained > 0 && "크레딧 +" + gained,
      opened && "연구소에 " + opened.name + "가 열렸다."].filter(Boolean).join("\n");
    // 클리어했으면 SKILL BOOK 창으로 이어진다
    el("report-continue").hidden = !cleared;
    el("report-leave").hidden = cleared;
    el("report").hidden = false;
    if (finished) Progress.countUse(["accuracy", "cost", "latency", "incident"]);
    applySubtitles();
    Sound.effect(cleared ? "clear" : "fail");
    el(cleared ? "report-continue" : "report-restart").focus();
    if (cleared && REWARD_EVENT[stage.id]) meetTerms([REWARD_EVENT[stage.id]]);
  }

  // ── 입력 ────────────────────────────────────────────────

  function cancelHold() {
    clearTimeout(holdTimer);
    holdTimer = null;
    el("restart-now").classList.remove("holding");
  }

  // 카드나 프롤로그가 떠 있으면 아무 키나 그것만 넘긴다. 아래 게임 조작까지 가지 않게 먼저 받는다.
  var swallowed = null;
  document.addEventListener("keydown", function (event) {
    if (!cardOpen && !prologueTimer) return;
    if (event.ctrlKey || event.altKey || event.metaKey || /^F\d/.test(event.code)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    swallowed = event.code;
    if (event.repeat) return;
    if (cardOpen) closeCard(); else endPrologue();
  }, true);
  document.addEventListener("keyup", function (event) {
    if (swallowed !== event.code) return;
    swallowed = null;
    event.preventDefault(); // Space를 뗄 때 뒤의 버튼이 눌리지 않게 한다
  }, true);
  el("term-layer").addEventListener("click", closeCard);
  el("prologue").addEventListener("click", function () { if (prologueTimer) endPrologue(); });

  // 이름을 길게 누르면 사라진 한글 자막이 다시 보인다. 그때는 버튼을 누른 것으로 치지 않는다.
  var revealTimer = null, revealed = null, skipClick = false;
  function endReveal() {
    clearTimeout(revealTimer);
    if (revealed) revealed.classList.remove("reveal");
    revealed = null;
  }
  document.addEventListener("pointerdown", function (event) {
    endReveal();
    skipClick = false;
    var node = event.target.closest("button, [data-label]");
    if (!node || !(node.dataset.label || node.querySelector("[data-label]"))) return;
    revealTimer = setTimeout(function () {
      revealed = node;
      skipClick = true;
      node.classList.add("reveal");
    }, CONFIG.revealHoldTime * 1000);
  });
  document.addEventListener("pointerup", endReveal);
  document.addEventListener("pointercancel", endReveal);
  document.addEventListener("click", function (event) {
    if (!skipClick) return;
    skipClick = false;
    event.preventDefault();
    event.stopPropagation();
  }, true);

  document.addEventListener("keydown", function (event) {
    // Enter를 누르고 있을 때 창이 연달아 넘어가지 않게 한다
    if (event.code === "Enter" && event.repeat) event.preventDefault();
    if (event.code === "Escape" && !settingsOpen && !(el("book").hidden && el("logbook").hidden && el("research").hidden)) showSelect();
    if (event.ctrlKey || event.altKey || event.metaKey || settingsOpen) return;
    if (!el("loadout").hidden) {
      var slot = CONFIG.commands.findIndex(function (c) { return c.code === event.code; });
      if (event.code === "Escape") showSelect();
      else if (slot >= 0 && !event.repeat) togglePlug(slot);
      return;
    }
    if (!isPlaying()) return;
    // 한글 입력 상태에서도 되도록 event.key가 아니라 event.code로 본다
    var code = event.code;
    var index = CONFIG.commands.findIndex(function (c) { return c.code === code; });
    var temp = CONFIG.temps[["Digit1", "Digit2", "Digit3"].indexOf(code)];
    if (index < 0 && !temp && code !== "KeyV" && code !== "KeyF" && code !== "Space" && code !== "KeyH" && code !== "KeyR" && code !== "Escape") return;
    event.preventDefault();
    if (event.repeat) return;

    if (code === "Space") togglePause();
    else if (code === "KeyH") toggleHint();
    else if (code === "Escape") { if (hintOpen) closeHint(); else if (state) closeMenu(); }
    else if (Lab.isActive() && code !== "KeyR") { if (!isFrozen()) Lab.press(code); }
    else if (code === "KeyV") inspect();
    else if (code === "KeyF") refuse();
    else if (code === "KeyR") {
      cancelHold();
      el("restart-now").classList.add("holding");
      holdTimer = setTimeout(begin, CONFIG.restartHoldTime * 1000);
    }
    else if (temp) setTemperature(temp);
    else if (menu) pick(index);
    else press(CONFIG.commands[index]);
  });
  document.addEventListener("keyup", function (event) {
    if (event.code === "KeyR") cancelHold();
    // 버튼에 초점이 있을 때 Space가 그 버튼까지 누르지 않게 한다
    if (event.code === "Space" && isPlaying()) event.preventDefault();
  });
  window.addEventListener("blur", cancelHold);
  document.addEventListener("visibilitychange", function () {
    if (!document.hidden) return;
    setPaused(true); // 다른 탭을 보는 동안 시간이 가지 않게 한다
    Sound.hush();
  });

  el("pause").addEventListener("click", togglePause);
  el("refuse").addEventListener("click", refuse);
  el("hint-icon").addEventListener("click", toggleHint);
  el("restart-now").addEventListener("click", begin);
  el("restart-now").style.setProperty("--hold", CONFIG.restartHoldTime + "s");
  el("leave").addEventListener("click", showSelect);
  el("report-restart").addEventListener("click", begin);
  el("report-leave").addEventListener("click", showSelect);
  el("report-continue").addEventListener("click", showSkillWindow);
  el("skill-leave").addEventListener("click", showSelect);
  el("book-open").addEventListener("click", openBook);
  el("book-close").addEventListener("click", showSelect);
  el("skill-next").addEventListener("click", function () {
    beginStage(STAGES[STAGES.indexOf(game.stage) + 1].id);
  });

  el("loadout-start").addEventListener("click", startPlugged);
  el("loadout-leave").addEventListener("click", showSelect);
  el("research-open").addEventListener("click", openResearch);
  el("research-close").addEventListener("click", showSelect);
  el("logbook-open").addEventListener("click", openLogbook);
  el("logbook-close").addEventListener("click", showSelect);
  el("prologue-start").addEventListener("click", function () {
    Progress.finishPrologue();
    showSelect();
  });

  document.querySelectorAll(".settings-open").forEach(function (button) {
    button.addEventListener("click", openSettings);
  });
  el("settings").addEventListener("close", function () { settingsOpen = false; });
  el("settings-close").addEventListener("click", function () { el("settings").close(); });
  el("set-ko").addEventListener("change", function () {
    Progress.change("alwaysKo", el("set-ko").checked);
    applySubtitles();
  });
  el("set-voice").addEventListener("change", function () {
    Progress.change("voice", !el("set-voice").checked);
    Sound.hush();
  });
  el("set-volume").addEventListener("input", function () {
    Progress.change("volume", Number(el("set-volume").value) / 100);
    el("set-volume-value").textContent = el("set-volume").value;
  });
  el("set-volume").addEventListener("change", function () { Sound.effect("done"); });
  el("replay-prologue").addEventListener("click", function () {
    el("settings").close();
    showPrologue();
  });

  if (Progress.isPrologueSeen()) showSelect();
  else showPrologue();
  requestAnimationFrame(frame);
})();
