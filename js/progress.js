// 기록 저장. localStorage가 막혀 있어도 게임은 계속된다(그때는 창을 닫으면 기록이 사라진다).
(function () {
  "use strict";
  var KEY = "agent-on-duty";
  var available = true;
  var best = {};       // { 스테이지 id: { points, grade } }
  var uses = {};       // { 자막 id: 쓰거나 만난 횟수 }
  var met = {};        // { 용어: 처음 만난 스테이지 id }
  var carded = {};     // { 용어: true } 카드로 보여준 용어
  var bought = {};     // { 업그레이드 id: true }
  var prologueSeen = false;
  var settings = Object.assign({}, CONFIG.defaultSettings);

  function isObject(value) { return !!value && typeof value === "object"; }

  function load() {
    try {
      var saved = JSON.parse(localStorage.getItem(KEY));
      if (!isObject(saved)) return;
      if (isObject(saved.best)) {
        STAGES.forEach(function (stage) {
          var record = saved.best[stage.id];
          if (record && typeof record.points === "number" && typeof record.grade === "string") {
            best[stage.id] = { points: record.points, grade: record.grade };
          }
        });
      }
      Object.keys(window.SUBTITLES).forEach(function (id) {
        if (isObject(saved.uses) && saved.uses[id] > 0) uses[id] = Number(saved.uses[id]);
      });
      TERMS.forEach(function (term) {
        if (isObject(saved.met) && typeof saved.met[term.en] === "string") met[term.en] = saved.met[term.en];
        if (isObject(saved.carded) && saved.carded[term.en]) carded[term.en] = true;
      });
      CONFIG.upgrades.forEach(function (u) {
        if (isObject(saved.bought) && saved.bought[u.id] === true) bought[u.id] = true;
      });
      Object.keys(settings).forEach(function (name) {
        if (isObject(saved.settings) && typeof saved.settings[name] === typeof settings[name]) {
          settings[name] = saved.settings[name];
        }
      });
      settings.volume = Math.min(1, Math.max(0, settings.volume));
      prologueSeen = saved.prologueSeen === true;
    } catch (e) { /* 저장된 값이 깨졌으면 처음부터 시작한다 */ }
    // 로그북이 생기기 전에 깬 스테이지의 용어도 넣어 준다
    STAGES.forEach(function (stage) { if (best[stage.id]) meetStageTerms(stage.id); });
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        version: 1, best: best, uses: uses, met: met, carded: carded,
        bought: bought, prologueSeen: prologueSeen, settings: settings
      }));
      available = true;
    } catch (e) { available = false; }
  }

  function meetStageTerms(stageId) {
    TERMS.forEach(function (term) {
      if (term.stage === stageId && !met[term.en]) met[term.en] = stageId;
    });
  }

  // 클리어한 결과를 남긴다. 최고 기록이 바뀌면 true
  function record(stageId, result) {
    var old = best[stageId];
    var isBest = !old || result.points > old.points;
    if (isBest) best[stageId] = { points: result.points, grade: result.grade };
    meetStageTerms(stageId);
    save();
    return isBest;
  }

  // 크레딧은 스테이지마다 가장 높은 등급으로 받는다. 등급이 오르면 차이만큼 늘어난다.
  function earned() {
    return Object.keys(best).reduce(function (sum, id) {
      var grade = CONFIG.grades.find(function (g) { return g.name === best[id].grade; });
      return sum + (grade ? grade.credits : 0);
    }, 0);
  }
  function credits() {
    return earned() - CONFIG.upgrades.reduce(function (sum, u) { return sum + (bought[u.id] ? u.cost : 0); }, 0);
  }

  load();
  window.Progress = {
    // 연구소
    credits: credits,
    upgrades: function () { return Object.keys(bought); },
    buy: function (upgrade) {
      if (bought[upgrade.id] || !best[upgrade.opens] || credits() < upgrade.cost) return false;
      bought[upgrade.id] = true;
      save();
      return true;
    },

    record: record,
    isOpen: function (index) { return index === 0 || !!best[STAGES[index - 1].id]; },
    bestOf: function (stageId) { return best[stageId] || null; },
    isAvailable: function () { return available; },

    // 한글 자막
    countUse: function (ids) {
      ids.forEach(function (id) { uses[id] = (uses[id] || 0) + 1; });
      save();
    },
    usesOf: function (id) { return uses[id] || 0; },

    // 용어
    showCard: function (en, stageId) {
      carded[en] = true;
      if (!met[en]) met[en] = stageId;
      save();
    },
    isCarded: function (en) { return !!carded[en]; },
    metAt: function (en) { return met[en] || null; },

    setting: function (name) { return settings[name]; },
    change: function (name, value) { settings[name] = value; save(); },
    isPrologueSeen: function () { return prologueSeen; },
    finishPrologue: function () { prologueSeen = true; save(); }
  };
})();
