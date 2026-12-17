(function () {
  var ctx = null;
  var muted = false;

  function ac() {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) ctx = new AC();
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }

  function tone(freq, when, dur, type, gainValue) {
    var c = ac();
    if (!c || muted) return;
    var osc = c.createOscillator();
    var gain = c.createGain();
    osc.type = type || "sine";
    osc.frequency.setValueAtTime(freq, when);
    gain.gain.setValueAtTime(0.0001, when);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, gainValue), when + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    osc.connect(gain).connect(c.destination);
    osc.start(when);
    osc.stop(when + dur + 0.02);
  }

  function noiseBed(seconds) {
    var c = ac();
    if (!c || muted) return;
    var length = Math.floor(c.sampleRate * 0.8);
    var buffer = c.createBuffer(1, length, c.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    var src = c.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    var filter = c.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(900, c.currentTime);
    filter.frequency.exponentialRampToValueAtTime(220, c.currentTime + seconds);
    var gain = c.createGain();
    gain.gain.setValueAtTime(0.0001, c.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.035, c.currentTime + 0.18);
    gain.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + seconds);
    src.connect(filter).connect(gain).connect(c.destination);
    src.start();
    src.stop(c.currentTime + seconds + 0.05);
  }

  function ticks(seconds) {
    var c = ac();
    if (!c || muted) return;
    var t = 0.08;
    var gap = 0.055;
    while (t < seconds - 0.35) {
      tone(720 + Math.random() * 180, c.currentTime + t, 0.03, "square", 0.012);
      t += gap;
      gap *= 1.065;
    }
  }

  window.TableAudio = {
    setMuted: function (value) {
      muted = Boolean(value);
    },
    isMuted: function () {
      return muted;
    },
    unlock: function () {
      ac();
    },
    chip: function (denom) {
      var c = ac();
      if (!c || muted) return;
      var freq = 520 + Math.min(6, Math.log10(denom || 100)) * 140;
      tone(freq, c.currentTime, 0.07, "triangle", 0.05);
      tone(freq * 1.5, c.currentTime + 0.02, 0.05, "sine", 0.02);
    },
    spin: function (seconds) {
      noiseBed(seconds);
      ticks(seconds);
    },
    win: function () {
      var c = ac();
      if (!c || muted) return;
      var now = c.currentTime + 0.02;
      tone(523.25, now, 0.18, "sine", 0.04);
      tone(659.25, now + 0.08, 0.2, "sine", 0.04);
      tone(783.99, now + 0.16, 0.28, "sine", 0.045);
    },
    lose: function () {
      var c = ac();
      if (!c || muted) return;
      tone(196, c.currentTime, 0.16, "sine", 0.03);
      tone(146, c.currentTime + 0.1, 0.22, "sine", 0.025);
    },
  };
})();
