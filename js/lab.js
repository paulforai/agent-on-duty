// 5장에서 모델을 만드는 화면(훈련, VRAM 채우기, 방법 고르기). 판정은 Engine에 맡긴다.
// 화면 위쪽 줄, 힌트, 카드, 일시정지는 ui.js의 것을 함께 쓴다.
(function () {
  "use strict";
  var SVG = "http://www.w3.org/2000/svg";
  var CHART = { width: 760, height: 340, left: 44, right: 10, top: 26, bottom: 34 };
  var MISS = {
    "oom": "OUT OF MEMORY. VRAM에 다 들어가지 않는다",
    "weak": "올라가기는 했는데 이 일을 하기에는 실력이 모자란다",
    "coarse": "올라가기는 했는데 너무 줄여서 답이 뭉개진다"
  };

  var host = null;      // ui.js가 넘겨준 { frozen, notify, meet, refresh, done }
  var lab = null;       // 스테이지의 lab 데이터. null이면 이 화면을 쓰지 않는 중이다
  var index = 0;        // 지금 하는 판
  var results = [];     // 끝난 판의 판정
  var over = false;     // 이 판이 끝나고 다음을 기다리는가
  var note = "";        // 판이 끝난 뒤 보여줄 글
  var elapsed = 0;      // 훈련이 흐른 시간
  var training = false;
  var picks = [];       // 5-2에서 일마다 고른 { model, quant }
  var job = 0;          // 5-2에서 지금 고르는 일
  var misses = [];      // 5-2에서 이 판에 틀린 이유
  var chosen = null;    // 5-3에서 고른 방법의 id

  function el(id) { return document.getElementById(id); }
  function make(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function fill(node, children) { node.replaceChildren.apply(node, children); }
  function round() { return lab.rounds[index]; }

  function start(data, callbacks) {
    lab = data;
    host = callbacks;
    results = [];
    openRound(0);
  }
  function stop() { lab = null; training = false; }

  function openRound(i) {
    index = i;
    over = training = false;
    note = "";
    elapsed = 0;
    job = 0;
    misses = [];
    chosen = null;
    picks = (round().jobs || []).map(function () { return { model: null, quant: null }; });
    host.refresh();
  }

  function finishRound(result, text, events) {
    results.push(result);
    over = true;
    training = false;
    note = text;
    Sound.effect(result.accuracy === 1 ? "done" : "warning");
    host.refresh();
    el("lab-next").focus({ preventScroll: true });
    host.meet(events);
  }

  function next() {
    if (!lab || !over || host.frozen()) return;
    if (index + 1 < lab.rounds.length) return openRound(index + 1);
    var all = results;
    stop();
    host.done(all);
  }

  // ── 그리기 ──────────────────────────────────────────────

  function render() {
    el("lab-count").textContent = "PROMPT " + (index + 1) + "/" + lab.rounds.length;
    el("lab-text").textContent = round().text;
    fill(el("lab-needs"), needs());
    el("lab-result").hidden = !over;
    if (over) {
      var accuracy = results[results.length - 1].accuracy;
      el("lab-result").classList.toggle("bad", accuracy < 1);
      fill(el("lab-result"), [make("b", "", "정확도 " + Math.round(accuracy * 100) + "%"), make("p", "", note)]);
    }
    el("lab-next").hidden = !over;
    el("lab-next").disabled = host.frozen();
    el("lab-next").textContent = index + 1 < lab.rounds.length ? "다음" : "실전으로";
    el("lab-title").textContent = { train: "TRAINING", fit: "VRAM " + CONFIG.gpu.vram + "GB", method: "METHOD" }[lab.type];
    ({ train: renderTraining, fit: renderFit, method: renderMethods })[lab.type]();
  }

  function needs() {
    if (lab.type === "train") return [make("li", "", "Dataset: " + round().dataset)];
    if (lab.type !== "fit") return [];
    return round().jobs.map(function (j) {
      return make("li", "", j.name + ": 실력 " + stars(j.skill) + " 이상, 정밀도 " +
        CONFIG.gpu.quants.find(function (q) { return q.precision === j.precision; }).id + " 이상");
    });
  }
  function stars(n) { return "★".repeat(n) + "☆".repeat(CONFIG.gpu.models.length - n); }

  function button(key, name, about, onClick, className) {
    var node = make("button", "command " + (className || ""));
    node.type = "button";
    node.disabled = over || host.frozen();
    node.append(make("span", "key", key), make("span", "name", name), make("span", "note", about));
    node.addEventListener("click", onClick);
    return node;
  }

  // ── 5-1 훈련 ────────────────────────────────────────────

  function epoch() { return Math.min(CONFIG.training.epochs, Math.floor(elapsed / CONFIG.training.epochTime)); }

  function shape(tag, attributes, text) {
    var node = document.createElementNS(SVG, tag);
    Object.keys(attributes).forEach(function (name) { node.setAttribute(name, attributes[name]); });
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function x(e) { return CHART.left + (CHART.width - CHART.left - CHART.right) * e / CONFIG.training.epochs; }
  function y(loss) {
    var height = CHART.height - CHART.top - CHART.bottom;
    return CHART.top + height * (1 - Math.min(loss, CONFIG.training.chartTop) / CONFIG.training.chartTop);
  }
  function shownVal(e) { return Engine.valLoss(CONFIG, round(), e) + ((round().noise || [])[e] || 0); }

  function curve(loss, last, className) {
    var points = [];
    for (var e = 0; e <= last; e++) points.push(x(e).toFixed(1) + "," + y(loss(e)).toFixed(1));
    return shape("polyline", { points: points.join(" "), "class": className });
  }

  function renderTraining() {
    var now = epoch(), all = CONFIG.training.epochs;
    var floor = CHART.height - CHART.bottom;
    var parts = [];
    function train(e) { return Engine.trainLoss(CONFIG, round(), e); }
    if (over) {
      var zones = Engine.stopZones(CONFIG, round());
      parts.push(shape("rect", { x: x(zones.full[0]), y: CHART.top, width: x(zones.full[1]) - x(zones.full[0]), height: floor - CHART.top, "class": "zone" }));
      parts.push(curve(train, all, "train rest"), curve(shownVal, all, "val rest"));
      parts.push(shape("text", { x: x(zones.best), y: CHART.top - 8, "text-anchor": "middle", "class": "best" }, "가장 좋은 때"));
    }
    parts.push(shape("path", { d: "M" + CHART.left + " " + CHART.top + "V" + floor + "H" + (CHART.width - CHART.right), "class": "axis" }));
    for (var e = 0; e <= all; e += 5) parts.push(shape("text", { x: x(e), y: floor + 20, "text-anchor": "middle" }, String(e)));
    parts.push(shape("text", { x: 0, y: CHART.top + 12 }, "Loss"));
    parts.push(curve(train, now, "train"), curve(shownVal, now, "val"));
    parts.push(shape("circle", { cx: x(now), cy: y(train(now)), r: 4, "class": "train" }), shape("circle", { cx: x(now), cy: y(shownVal(now)), r: 5, "class": "val" }));
    if (over) parts.push(shape("path", { d: "M" + x(now) + " " + CHART.top + "V" + floor, "class": "stopped" }));
    var svg = shape("svg", { viewBox: "0 0 " + CHART.width + " " + CHART.height, role: "img", "aria-label": "Epoch " + now + ", Validation Loss " + shownVal(now).toFixed(2) });
    svg.append.apply(svg, parts);

    var legend = make("p", "legend");
    legend.append(make("b", "", "Epoch " + now), make("span", "train", "┄ Training Loss " + train(now).toFixed(2)),
      make("span", "val", "━ Validation Loss " + shownVal(now).toFixed(2)));
    if (isOverfit()) legend.append(make("b", "overfit", "OVERFITTING"));
    fill(el("lab-stage"), [legend, svg]);

    // 훈련하는 동안 매번 새로 만들면 누르던 버튼이 사라지므로 바뀔 때만 만든다
    var mode = [index, training, over, host.frozen()].join();
    if (el("lab-buttons").dataset.mode === mode) return;
    el("lab-buttons").dataset.mode = mode;
    el("lab-buttons").className = "lab-buttons two";
    var begin = button("Q", "Training", "훈련을 시작한다", beginTraining, training ? "running" : "");
    var halt = button("W", "STOP", "지금 모델로 정한다", stopTraining, "stop");
    if (training) begin.disabled = true;
    else halt.disabled = true;
    fill(el("lab-buttons"), [begin, halt]);
  }

  // 정답 구간을 확실히 지난 뒤에만 경고한다
  function isOverfit() { return epoch() > Engine.stopZones(CONFIG, round()).half[1]; }

  function beginTraining() {
    if (training || over || host.frozen()) return;
    training = true;
    Sound.effect("press");
    host.refresh();
  }

  function stopTraining() {
    if (!training || host.frozen()) return;
    var zones = Engine.stopZones(CONFIG, round());
    var result = Engine.judgeStop(CONFIG, round(), epoch());
    var text = "Epoch " + epoch() + "에서 멈췄다. 가장 좋은 때는 " + zones.best + "였다. " +
      (result.accuracy === 1 ? "처음 보는 자료도 잘 푼다."
        : epoch() < zones.best ? "아직 덜 배웠다." : "훈련 자료만 잘 풀고 처음 보는 자료에는 약해졌다.");
    finishRound(result, text, index === 0 ? ["early-stop", "loss"] : index === 1 ? ["overfit", "validation"] : []);
  }

  function advance(seconds) {
    if (!training) return;
    var before = epoch();
    elapsed += seconds;
    if (epoch() === before) return;
    render();
    if (epoch() >= CONFIG.training.epochs) stopTraining();
  }

  // ── 5-2 VRAM 채우기 ──────────────────────────────────────

  function renderFit() {
    var gpu = CONFIG.gpu;
    var memory = make("div", "vram");
    var total = 0;
    function box(size, label, className) {
      var node = make("div", "vram-box " + className, label);
      node.style.width = size / gpu.vram * 100 + "%";
      memory.append(node);
      total += size;
    }
    if (round().busy) box(round().busy, "도면 프로그램\n" + round().busy + "GB", "busy");
    picks.forEach(function (p, i) {
      if (p.model && p.quant) box(Engine.vramOf(CONFIG, p.model, p.quant), p.model.id + " " + p.quant.id + "\n" + Engine.vramOf(CONFIG, p.model, p.quant) + "GB", i === job && !over ? "on" : "");
    });
    total = Number(total.toFixed(1));
    memory.classList.toggle("over", total > gpu.vram);
    var frame = make("div", "vram-frame");
    var scale = make("div", "vram-scale");
    for (var i = 0; i < gpu.vram; i++) scale.append(make("span", "", i + 1 + "GB"));
    frame.append(memory, scale);

    var jobs = make("div", "jobs");
    picks.forEach(function (p, i) {
      var row = make("button", "job" + (i === job && !over ? " on" : ""));
      row.type = "button";
      row.disabled = over || host.frozen();
      row.append(make("b", "", round().jobs[i].name), make("span", "", formula(p)));
      row.addEventListener("click", function () { job = i; host.refresh(); });
      jobs.append(row);
    });
    var sum = make("p", "legend" + (total > gpu.vram ? " over" : ""), "VRAM " + total + "/" + gpu.vram + "GB");
    fill(el("lab-stage"), [sum, frame, jobs]);

    var buttons = gpu.models.map(function (m, i) {
      return button("QWE"[i], m.id, "실력 " + stars(m.skill), function () { choose("model", m); }, picks[job].model === m && !over ? "item on" : "");
    }).concat(gpu.quants.map(function (q, i) {
      return button("ASD"[i], q.id, "숫자 하나 " + q.bytes + "바이트", function () { choose("quant", q); }, picks[job].quant === q && !over ? "item on" : "");
    }));
    var load = button("Z", "Load", misses.length ? "이번이 마지막 기회다" : "VRAM에 올린다", loadModels, "send");
    if (!isPicked()) load.disabled = true;
    buttons.push(load);
    if (picks.length > 1) buttons.push(button("X", "다음 일", "고를 일을 바꾼다", nextJob));
    el("lab-buttons").dataset.mode = "";
    el("lab-buttons").className = "lab-buttons";
    fill(el("lab-buttons"), buttons);
  }

  function formula(p) {
    if (!p.model) return "모델을 고른다";
    if (!p.quant) return p.model.id + " " + stars(p.model.skill) + ". 이제 정밀도를 고른다";
    return p.model.params + "B × " + p.quant.bytes + " × " + CONFIG.gpu.overhead + " = " + Engine.vramOf(CONFIG, p.model, p.quant) + "GB";
  }
  function isPicked() { return picks.every(function (p) { return p.model && p.quant; }); }

  function choose(name, value) {
    if (over || host.frozen()) return;
    picks[job][name] = value;
    Sound.effect("press");
    host.refresh();
  }
  function nextJob() {
    if (over || host.frozen() || picks.length < 2) return;
    job = (job + 1) % picks.length;
    host.refresh();
  }

  function loadModels() {
    if (over || host.frozen() || !isPicked()) return;
    var miss = Engine.checkFit(CONFIG, round(), picks);
    if (miss) misses.push(miss);
    if (miss && misses.length < CONFIG.gpu.tryAccuracy.length - 1) {
      host.notify(MISS[miss] + ". 한 번 더 고를 수 있다", true);
      Sound.effect("warning");
      host.refresh();
      return host.meet(["parameter"]);
    }
    host.notify("");
    finishRound(Engine.judgeFit(CONFIG, misses), miss ? MISS[miss] + "." : "모델이 올라갔다. 일을 시작한다.",
      ["parameter", "vram"].concat(index > 0 ? "quantization" : [], index === lab.rounds.length - 1 ? "local" : []));
  }

  // ── 5-3 방법 고르기 ──────────────────────────────────────

  // opens가 있는 주문이 나와야 그 방법이 열린다
  function isLocked(method) {
    var opener = lab.rounds.findIndex(function (r) { return r.opens === method.id; });
    return opener > index;
  }

  function renderMethods() {
    fill(el("lab-stage"), [make("p", "legend", over ? "" : "이 주문을 어디로 보낼까?")]);
    el("lab-buttons").dataset.mode = "";
    el("lab-buttons").className = "lab-buttons wide";
    fill(el("lab-buttons"), lab.methods.map(function (m, i) {
      var locked = isLocked(m);
      var state = !over ? "" : m.id === round().answer ? "item on" : m.id === chosen ? "missed" : "";
      var node = button(CONFIG.commands[i].key, m.name, locked ? "🔒" : m.note, function () { send(m); }, locked ? "locked" : state);
      if (locked) node.disabled = true;
      return node;
    }));
  }

  function send(method) {
    if (over || host.frozen() || isLocked(method)) return;
    chosen = method.id;
    var result = Engine.judgeMethod(CONFIG, round(), method.id);
    var text = result.accuracy === 1 ? round().good : (round().partial || {})[method.id] || round().bad;
    finishRound(result, text, { lora: ["lora"], finetune: ["finetune"], distill: ["distill"] }[round().answer] || []);
  }

  // ── 입력 ────────────────────────────────────────────────

  // code에 맞는 버튼을 누른다. 이 화면의 키면 true
  function press(code) {
    var command = CONFIG.commands.find(function (c) { return c.code === code; });
    if (!command) return false;
    var target = Array.prototype.find.call(el("lab-buttons").children, function (node) {
      return node.querySelector(".key").textContent === command.key;
    });
    if (target && !target.disabled) target.click();
    return true;
  }

  el("lab-next").addEventListener("click", next);
  window.Lab = { start: start, stop: stop, render: render, advance: advance, press: press, isActive: function () { return !!lab; } };
})();
