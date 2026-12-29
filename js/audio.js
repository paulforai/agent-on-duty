// 효과음(Web Audio)과 음성(speechSynthesis). 소리를 낼 수 없는 환경이면 조용히 넘어간다.
(function () {
  "use strict";
  var audio = null;
  var unlocked = false;   // 첫 클릭이나 키 입력 전에는 소리를 내지 않는다
  var lastSpoken = {};    // 문구별로 마지막에 말한 시각
  var turn = {};          // 명령마다 문구를 번갈아 쓰기 위한 순번

  // [주파수(Hz), 시작(초), 길이(초)]
  var EFFECTS = {
    press: { wave: "square", gain: 0.12, notes: [[520, 0, 0.05]] },
    done: { wave: "triangle", gain: 0.3, notes: [[520, 0, 0.07], [780, 0.07, 0.1]] },
    warning: { wave: "sawtooth", gain: 0.16, notes: [[220, 0, 0.12], [165, 0.13, 0.18]] },
    card: { wave: "sine", gain: 0.3, notes: [[660, 0, 0.08], [990, 0.08, 0.14]] },
    clear: { wave: "triangle", gain: 0.3, notes: [[523, 0, 0.1], [659, 0.1, 0.1], [784, 0.2, 0.22]] },
    fail: { wave: "triangle", gain: 0.3, notes: [[330, 0, 0.15], [247, 0.15, 0.3]] }
  };

  function volume() { return Progress.setting("volume"); }

  function unlock() {
    unlocked = true;
    try {
      if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === "suspended") audio.resume();
    } catch (e) { audio = null; }
  }

  function effect(name) {
    if (!unlocked || !audio || !volume()) return;
    try {
      var sound = EFFECTS[name];
      sound.notes.forEach(function (note) {
        var from = audio.currentTime + note[1];
        var oscillator = audio.createOscillator();
        var gain = audio.createGain();
        oscillator.type = sound.wave;
        oscillator.frequency.value = note[0];
        gain.gain.setValueAtTime(sound.gain * volume(), from);
        gain.gain.exponentialRampToValueAtTime(0.0001, from + note[2]);
        oscillator.connect(gain).connect(audio.destination);
        oscillator.start(from);
        oscillator.stop(from + note[2]);
      });
    } catch (e) { /* 소리가 안 나도 게임은 계속된다 */ }
  }

  // 인터넷 없이도 되도록 컴퓨터에 설치된 en-US 음성만 쓴다
  function findVoice() {
    return speechSynthesis.getVoices().find(function (v) {
      return v.localService && v.lang.replace("_", "-") === "en-US";
    });
  }

  // after가 true면 앞의 말이 끝난 뒤에 이어서 말한다
  function say(text, after) {
    if (!unlocked || !text || !volume() || !Progress.setting("voice")) return;
    try {
      var now = Date.now();
      if (now - (lastSpoken[text] || 0) < CONFIG.voiceRepeatGap * 1000) return;
      var voice = findVoice();
      if (!voice) return;
      lastSpoken[text] = now;
      var line = new SpeechSynthesisUtterance(text);
      line.voice = voice;
      line.lang = "en-US";
      line.volume = volume();
      if (!after) speechSynthesis.cancel();
      speechSynthesis.speak(line);
    } catch (e) { /* 음성이 없으면 글자만 보여준다 */ }
  }

  function hush() {
    try { speechSynthesis.cancel(); } catch (e) { /* 음성이 없는 환경 */ }
  }

  // 명령에 쓸 문구를 번갈아 고른다
  function nextLine(commandId) {
    var lines = window.VOICE_LINES.commands[commandId];
    if (!lines) return "";
    turn[commandId] = (turn[commandId] || 0) + 1;
    return lines[(turn[commandId] - 1) % lines.length];
  }

  document.addEventListener("pointerdown", unlock, true);
  document.addEventListener("keydown", unlock, true);
  window.Sound = { effect: effect, say: say, hush: hush, nextLine: nextLine };
})();
