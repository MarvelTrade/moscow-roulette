(function () {
  var START = 10000;
  var STORE = "moscow-roulette-v1";
  var DENOMS = [50, 100, 500, 1000, 5000];
  var HISTORY_MAX = 14;

  var balance = START;
  var bets = new Map();
  var lastBets = [];
  var history = [];
  var denom = 100;
  var spinning = false;
  var wheelAngle = 0;
  var ballAngle = 0;
  var spotByKey = new Map();
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  var balanceEl = document.getElementById("balance");
  var stakeEl = document.getElementById("stake");
  var statusEl = document.getElementById("status");
  var resultNum = document.getElementById("resultNum");
  var resultSub = document.getElementById("resultSub");
  var resultKicker = document.getElementById("resultKicker");
  var historyEl = document.getElementById("history");
  var felt = document.getElementById("felt");
  var wheelRotator = document.getElementById("wheelRotator");
  var ballRotator = document.getElementById("ballRotator");
  var ball = document.getElementById("ball");
  var spinBtn = document.getElementById("spin");
  var clearBtn = document.getElementById("clear");
  var repeatBtn = document.getElementById("repeat");
  var resetBtn = document.getElementById("reset");
  var soundBtn = document.getElementById("sound");
  var rulesBtn = document.getElementById("rulesBtn");
  var rules = document.getElementById("rules");
  var announce = document.getElementById("announce");

  function format(n) {
    return new Intl.NumberFormat("ru-RU").format(n);
  }

  function prefersReduce() {
    return reduceMotion.matches;
  }

  function setStatus(text) {
    statusEl.textContent = text;
  }

  function announceText(text) {
    announce.textContent = text;
  }

  function chipLabel(amount) {
    if (amount >= 1000) {
      var k = amount / 1000;
      var text = Number.isInteger(k) ? String(k) : k.toFixed(1).replace(".", ",");
      return text + "к";
    }
    return String(amount);
  }

  function denomColor(amount) {
    var chosen = DENOMS[0];
    for (var i = 0; i < DENOMS.length; i++) {
      if (DENOMS[i] <= amount) chosen = DENOMS[i];
    }
    return chosen;
  }

  function load() {
    try {
      var raw = localStorage.getItem(STORE);
      if (!raw) return;
      var data = JSON.parse(raw);
      if (typeof data.balance !== "number" || data.balance < 0 || data.balance > 1e9) return;
      balance = Math.floor(data.balance);
      if (Array.isArray(data.history)) {
        history = data.history.filter(function (n) {
          return Number.isInteger(n) && n >= 0 && n <= 36;
        }).slice(0, HISTORY_MAX);
      }
      if (Array.isArray(data.bets)) {
        data.bets.forEach(function (pair) {
          if (!pair || !Roulette.isValidKey(pair[0])) return;
          var amount = pair[1];
          if (!Number.isInteger(amount) || amount <= 0 || amount > 1000000) return;
          bets.set(pair[0], amount);
        });
      }
      if (Array.isArray(data.lastBets)) {
        lastBets = data.lastBets.filter(function (pair) {
          return pair && Roulette.isValidKey(pair[0]) && Number.isInteger(pair[1]) && pair[1] > 0;
        });
      }
      if (data.muted) TableAudio.setMuted(true);
      if (DENOMS.indexOf(data.denom) !== -1) denom = data.denom;
    } catch (err) {
      balance = START;
      bets = new Map();
      history = [];
    }
  }

  function save() {
    var payload = {
      balance: balance,
      bets: Array.from(bets.entries()),
      lastBets: lastBets,
      history: history,
      muted: TableAudio.isMuted(),
      denom: denom,
    };
    try {
      localStorage.setItem(STORE, JSON.stringify(payload));
    } catch (err) {
      /* private mode */
    }
  }

  function polar(cx, cy, r, angle) {
    return [cx + r * Math.sin(angle), cy - r * Math.cos(angle)];
  }

  function wedgePath(cx, cy, r0, r1, a0, a1) {
    var large = a1 - a0 > Math.PI ? 1 : 0;
    var p0 = polar(cx, cy, r1, a0);
    var p1 = polar(cx, cy, r1, a1);
    var p2 = polar(cx, cy, r0, a1);
    var p3 = polar(cx, cy, r0, a0);
    return (
      "M" + p0[0].toFixed(2) + " " + p0[1].toFixed(2) +
      "A" + r1 + " " + r1 + " 0 " + large + " 1 " + p1[0].toFixed(2) + " " + p1[1].toFixed(2) +
      "L" + p2[0].toFixed(2) + " " + p2[1].toFixed(2) +
      "A" + r0 + " " + r0 + " 0 " + large + " 0 " + p3[0].toFixed(2) + " " + p3[1].toFixed(2) +
      "Z"
    );
  }

  function buildWheel() {
    var svg = document.getElementById("wheelSvg");
    var ns = "http://www.w3.org/2000/svg";
    var slice = (Math.PI * 2) / 37;
    var cx = 200;
    var cy = 200;
    Roulette.WHEEL.forEach(function (num, index) {
      var a0 = (index - 0.5) * slice;
      var a1 = (index + 0.5) * slice;
      var path = document.createElementNS(ns, "path");
      path.setAttribute("d", wedgePath(cx, cy, 78, 196, a0, a1));
      var color = Roulette.colorOf(num);
      path.setAttribute("fill", color === "red" ? "#9d1c2b" : color === "black" ? "#141418" : "#0c7a45");
      path.setAttribute("stroke", "#0a090b");
      path.setAttribute("stroke-width", "1.4");
      svg.appendChild(path);

      var label = document.createElementNS(ns, "text");
      var pos = polar(cx, cy, 156, index * slice);
      label.setAttribute("x", pos[0].toFixed(2));
      label.setAttribute("y", pos[1].toFixed(2));
      label.setAttribute("text-anchor", "middle");
      label.setAttribute("dominant-baseline", "middle");
      label.setAttribute(
        "transform",
        "rotate(" + ((index * slice * 180) / Math.PI).toFixed(3) + " " + pos[0].toFixed(2) + " " + pos[1].toFixed(2) + ")"
      );
      label.textContent = String(num);
      svg.appendChild(label);
    });
  }

  function makeSpot(key, label, className, title) {
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "spot " + className;
    btn.dataset.key = key;
    btn.title = title;
    var text = document.createElement("span");
    text.className = "spot-label";
    text.textContent = label;
    var chip = document.createElement("span");
    chip.className = "chip";
    chip.hidden = true;
    btn.appendChild(text);
    btn.appendChild(chip);
    btn.addEventListener("click", function () {
      place(key);
    });
    btn.addEventListener("contextmenu", function (event) {
      event.preventDefault();
      remove(key, denom);
    });
    btn.addEventListener("keydown", function (event) {
      if (event.key === "Backspace" || event.key === "Delete") {
        event.preventDefault();
        remove(key, denom);
      }
    });
    spotByKey.set(key, btn);
    return btn;
  }

  function buildFelt() {
    var zero = makeSpot("n:0", "0", "spot-zero", "Зеро · 35 к 1");
    felt.appendChild(zero);

    for (var col = 0; col < 12; col++) {
      for (var row = 0; row < 3; row++) {
        var num = 3 - row + col * 3;
        var spot = makeSpot("n:" + num, String(num), "spot-num is-" + Roulette.colorOf(num), num + " · 35 к 1");
        spot.style.gridColumn = String(col + 2);
        spot.style.gridRow = String(row + 1);
        felt.appendChild(spot);
      }
    }

    var columns = [
      ["c:3", "2:1", 1],
      ["c:2", "2:1", 2],
      ["c:1", "2:1", 3],
    ];
    columns.forEach(function (spec) {
      var spot = makeSpot(spec[0], spec[1], "spot-out", "Колонна · 2 к 1");
      spot.style.gridColumn = "14";
      spot.style.gridRow = String(spec[2]);
      felt.appendChild(spot);
    });

    [
      ["d:1", "1–12", 2],
      ["d:2", "13–24", 6],
      ["d:3", "25–36", 10],
    ].forEach(function (spec) {
      var spot = makeSpot(spec[0], spec[1], "spot-out", "Дюжина · 2 к 1");
      spot.style.gridColumn = spec[2] + " / span 4";
      spot.style.gridRow = "4";
      felt.appendChild(spot);
    });

    [
      ["low", "1–18", 2],
      ["even", "Чёт", 4],
      ["red", "Красное", 6],
      ["black", "Чёрное", 8],
      ["odd", "Нечёт", 10],
      ["high", "19–36", 12],
    ].forEach(function (spec) {
      var extra = spec[0] === "red" || spec[0] === "black" ? " is-" + spec[0] : "";
      var spot = makeSpot(spec[0], spec[1], "spot-out" + extra, spec[1] + " · 1 к 1");
      spot.style.gridColumn = spec[2] + " / span 2";
      spot.style.gridRow = "5";
      felt.appendChild(spot);
    });
  }

  function renderBets() {
    var stake = 0;
    spotByKey.forEach(function (el, key) {
      var amount = bets.get(key) || 0;
      stake += amount;
      var chip = el.querySelector(".chip");
      chip.hidden = amount === 0;
      if (amount > 0) {
        chip.textContent = chipLabel(amount);
        chip.dataset.denom = String(denomColor(amount));
      }
      el.classList.toggle("has-bet", amount > 0);
      var base = el.title.split(" · ")[0];
      el.setAttribute("aria-label", amount > 0 ? base + ", ставка " + format(amount) : base);
    });
    stakeEl.textContent = format(stake);
    balanceEl.textContent = format(balance);
    clearBtn.disabled = spinning || stake === 0;
    var repeatCost = lastBets.reduce(function (sum, pair) { return sum + pair[1]; }, 0);
    repeatBtn.disabled = spinning || stake > 0 || repeatCost === 0 || repeatCost > balance;
    spinBtn.classList.toggle("is-ready", !spinning && stake > 0);
    document.querySelectorAll(".denom").forEach(function (btn) {
      var on = Number(btn.dataset.denom) === denom;
      btn.setAttribute("aria-checked", on ? "true" : "false");
    });
    soundBtn.setAttribute("aria-pressed", TableAudio.isMuted() ? "false" : "true");
    soundBtn.setAttribute("aria-label", TableAudio.isMuted() ? "Включить звук" : "Выключить звук");
  }

  function renderHistory() {
    historyEl.replaceChildren();
    if (!history.length) {
      var empty = document.createElement("li");
      empty.className = "history-empty";
      empty.textContent = "Пока пусто";
      historyEl.appendChild(empty);
      return;
    }
    history.forEach(function (num) {
      var li = document.createElement("li");
      li.className = "pill is-" + Roulette.colorOf(num);
      li.textContent = String(num);
      li.setAttribute("aria-label", num + ", " + Roulette.describe(num));
      historyEl.appendChild(li);
    });
  }

  function showResult(num, kicker, sub) {
    resultNum.textContent = num === null ? "" : String(num);
    resultNum.className = "readout-num" + (num === null ? " is-idle" : " is-" + Roulette.colorOf(num));
    resultKicker.textContent = kicker;
    resultSub.textContent = sub;
  }

  function paintHits(num) {
    spotByKey.forEach(function (el, key) {
      el.classList.toggle("hit", Roulette.wins(key, num));
    });
  }

  function clearHits() {
    spotByKey.forEach(function (el) {
      el.classList.remove("hit");
    });
  }

  function place(key) {
    if (spinning) return;
    TableAudio.unlock();
    clearHits();
    if (balance < denom) {
      balanceEl.parentElement.classList.add("shake");
      setStatus("Не хватает фишек на номинал " + format(denom));
      announceText("Не хватает фишек");
      return;
    }
    balance -= denom;
    bets.set(key, (bets.get(key) || 0) + denom);
    TableAudio.chip(denom);
    setStatus("Фишка " + format(denom) + " на столе");
    renderBets();
    save();
  }

  function remove(key, amount) {
    if (spinning) return;
    var current = bets.get(key) || 0;
    if (!current) return;
    var take = Math.min(amount, current);
    current -= take;
    if (current === 0) bets.delete(key);
    else bets.set(key, current);
    balance += take;
    TableAudio.chip(Math.max(50, take));
    setStatus("Фишка снята");
    renderBets();
    save();
  }

  function clearBets() {
    if (spinning || bets.size === 0) return;
    var refund = 0;
    bets.forEach(function (amount) { refund += amount; });
    bets.clear();
    balance += refund;
    setStatus("Ставки вернулись в банк");
    renderBets();
    save();
  }

  function repeat() {
    if (spinning || bets.size || !lastBets.length) return;
    var cost = lastBets.reduce(function (sum, pair) { return sum + pair[1]; }, 0);
    if (cost > balance) {
      setStatus("Не хватает фишек, чтобы повторить");
      return;
    }
    lastBets.forEach(function (pair) {
      bets.set(pair[0], (bets.get(pair[0]) || 0) + pair[1]);
    });
    balance -= cost;
    TableAudio.chip(100);
    setStatus("Прошлые ставки снова на сукне");
    renderBets();
    save();
  }

  function hardReset() {
    bets.clear();
    lastBets = [];
    history = [];
    balance = START;
    wheelAngle = 0;
    ballAngle = 0;
    wheelRotator.style.transform = "rotate(0deg)";
    ballRotator.style.transform = "rotate(0deg)";
    ball.style.transform = "translateY(0)";
    clearHits();
    showResult(null, "К выпадению", "Новый вечер, банк полный");
    setStatus("Банк снова " + format(START));
    announceText("Банк сброшен до 10 000 фишек");
    renderBets();
    renderHistory();
    save();
  }

  function outcomeCopy(num, settled) {
    if (settled.staked === 0) return Roulette.describe(num);
    if (settled.net > 0) return Roulette.describe(num) + " · плюс " + format(settled.net);
    if (settled.net === 0) return Roulette.describe(num) + " · в ноль";
    return Roulette.describe(num) + " · минус " + format(-settled.net);
  }

  function commitTransform(el, value) {
    el.getAnimations().forEach(function (anim) { anim.cancel(); });
    el.style.transform = value;
  }

  function animateWheel(from, to, duration) {
    if (prefersReduce()) {
      commitTransform(wheelRotator, "rotate(" + to + "deg)");
      return Promise.resolve();
    }
    wheelRotator.style.transform = "rotate(" + from + "deg)";
    var anim = wheelRotator.animate(
      [
        { transform: "rotate(" + from + "deg)" },
        { transform: "rotate(" + to + "deg)" },
      ],
      { duration: duration, easing: "cubic-bezier(0.08, 0.62, 0.05, 1)", fill: "forwards" }
    );
    return anim.finished.then(function () {
      commitTransform(wheelRotator, "rotate(" + to + "deg)");
    });
  }

  function animateBall(from, to, duration) {
    if (prefersReduce()) {
      commitTransform(ballRotator, "rotate(" + to + "deg)");
      ball.style.transform = "translateY(26px)";
      return Promise.resolve();
    }
    ballRotator.style.transform = "rotate(" + from + "deg)";
    var spinAnim = ballRotator.animate(
      [
        { transform: "rotate(" + from + "deg)", easing: "cubic-bezier(0.07, 0.55, 0.12, 1)" },
        { transform: "rotate(" + (to + 34) + "deg)", offset: 0.78, easing: "ease-out" },
        { transform: "rotate(" + (to - 16) + "deg)", offset: 0.88, easing: "ease-in-out" },
        { transform: "rotate(" + (to + 6) + "deg)", offset: 0.95, easing: "ease-out" },
        { transform: "rotate(" + to + "deg)", offset: 1 },
      ],
      { duration: duration, fill: "forwards" }
    );
    ball.animate(
      [
        { transform: "translateY(0px)", offset: 0 },
        { transform: "translateY(0px)", offset: 0.68, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" },
        { transform: "translateY(30px)", offset: 0.88 },
        { transform: "translateY(22px)", offset: 0.94 },
        { transform: "translateY(26px)", offset: 1 },
      ],
      { duration: duration, fill: "forwards" }
    );
    return spinAnim.finished.then(function () {
      commitTransform(ballRotator, "rotate(" + to + "deg)");
      ball.getAnimations().forEach(function (anim) { anim.cancel(); });
      ball.style.transform = "translateY(26px)";
    });
  }

  function nextBallAngle(current, minTurns) {
    var minTravel = 360 * minTurns;
    var end = -Math.ceil((minTravel - current) / 360) * 360;
    if (current - end < minTravel) end -= 360;
    return end;
  }

  async function spin() {
    if (spinning) return;
    spinning = true;
    TableAudio.unlock();
    clearHits();
    felt.classList.add("is-locked");
    spinBtn.disabled = true;
    spinBtn.textContent = "Крутится";
    document.documentElement.dataset.state = "spinning";
    var snapshot = Array.from(bets.entries());
    if (snapshot.length) lastBets = snapshot.map(function (pair) { return [pair[0], pair[1]]; });

    var index = Math.floor(Math.random() * 37);
    var num = Roulette.WHEEL[index];
    var turns = prefersReduce() ? 1 : 6 + Math.floor(Math.random() * 2);
    var ballTurns = prefersReduce() ? 1 : turns + 3;
    var nextWheel = Roulette.rotationForPocket(index, wheelAngle, turns);
    var nextBall = nextBallAngle(ballAngle, ballTurns);
    var wheelMs = prefersReduce() ? 380 : 5600;
    var ballMs = prefersReduce() ? 420 : 6900;

    showResult(null, "Шарик в пути", "Колесо набирает ход");
    setStatus("Смотрите на метку сверху");
    announceText("Колесо крутится");
    renderBets();
    if (!prefersReduce()) TableAudio.spin(ballMs / 1000);

    try {
      await Promise.all([
        animateWheel(wheelAngle, nextWheel, wheelMs),
        animateBall(ballAngle, nextBall, ballMs),
      ]);
    } catch (err) {
      commitTransform(wheelRotator, "rotate(" + nextWheel + "deg)");
      commitTransform(ballRotator, "rotate(" + nextBall + "deg)");
    }

    wheelAngle = nextWheel;
    ballAngle = nextBall;
    var settled = Roulette.settle(snapshot, num);
    balance += settled.returned;
    bets.clear();
    history.unshift(num);
    if (history.length > HISTORY_MAX) history.length = HISTORY_MAX;
    paintHits(num);
    var line = outcomeCopy(num, settled);
    showResult(num, "Выпало", line);
    setStatus(
      settled.staked === 0
        ? "Пустой спин"
        : settled.net > 0
          ? "Касса платит"
          : settled.net === 0
            ? "Вышли в ноль"
            : "Сукно забрало ставки"
    );
    announceText("Выпало " + num + ". " + line);
    if (settled.net > 0) TableAudio.win();
    else if (settled.staked > 0) TableAudio.lose();

    spinning = false;
    felt.classList.remove("is-locked");
    spinBtn.disabled = false;
    spinBtn.textContent = "Крутить";
    document.documentElement.dataset.state = "idle";
    renderBets();
    renderHistory();
    save();
  }

  function bindDenoms() {
    document.querySelectorAll(".denom").forEach(function (btn) {
      btn.addEventListener("click", function () {
        denom = Number(btn.dataset.denom);
        TableAudio.unlock();
        renderBets();
        save();
      });
    });
    document.querySelector(".denoms").addEventListener("keydown", function (event) {
      if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
      event.preventDefault();
      var dir = event.key === "ArrowRight" ? 1 : -1;
      var index = DENOMS.indexOf(denom);
      var next = DENOMS[(index + dir + DENOMS.length) % DENOMS.length];
      denom = next;
      var target = document.querySelector('.denom[data-denom="' + next + '"]');
      if (target) target.focus();
      renderBets();
      save();
    });
  }

  function restoreWheel() {
    if (!history.length) {
      showResult(null, "К выпадению", "Поставьте фишки на сукно");
      return;
    }
    var num = history[0];
    var index = Roulette.WHEEL.indexOf(num);
    wheelAngle = Roulette.angleForPocket(index);
    ballAngle = 0;
    wheelRotator.style.transform = "rotate(" + wheelAngle + "deg)";
    ballRotator.style.transform = "rotate(0deg)";
    ball.style.transform = "translateY(26px)";
    showResult(num, "Последнее", Roulette.describe(num));
    paintHits(num);
  }

  buildWheel();
  buildFelt();
  load();
  var reserved = 0;
  bets.forEach(function (amount) { reserved += amount; });
  if (balance + reserved < 0) balance = START;
  bindDenoms();
  restoreWheel();
  renderBets();
  renderHistory();
  setStatus(bets.size ? "Ставки на месте" : "Левая кнопка ставит, правая снимает");

  spinBtn.addEventListener("click", spin);
  clearBtn.addEventListener("click", clearBets);
  repeatBtn.addEventListener("click", repeat);
  rulesBtn.addEventListener("click", function () { rules.showModal(); });
  document.getElementById("rulesClose").addEventListener("click", function () { rules.close(); });

  var resetArmed = false;
  var resetTimer = 0;
  function disarmReset() {
    resetArmed = false;
    resetBtn.classList.remove("is-armed");
    resetBtn.textContent = "Новый вечер";
  }
  resetBtn.addEventListener("click", function () {
    var dirty = balance !== START || bets.size > 0 || history.length > 0;
    if (dirty && !resetArmed) {
      resetArmed = true;
      resetBtn.classList.add("is-armed");
      resetBtn.textContent = "Точно сбросить";
      window.clearTimeout(resetTimer);
      resetTimer = window.setTimeout(disarmReset, 6000);
      return;
    }
    window.clearTimeout(resetTimer);
    disarmReset();
    hardReset();
  });

  soundBtn.addEventListener("click", function () {
    TableAudio.setMuted(!TableAudio.isMuted());
    if (!TableAudio.isMuted()) {
      TableAudio.unlock();
      TableAudio.chip(100);
    }
    renderBets();
    save();
  });

  document.addEventListener("keydown", function (event) {
    if (event.code !== "Space" || event.repeat) return;
    if (event.target !== document.body && event.target !== document.documentElement) return;
    event.preventDefault();
    spin();
  });

  balanceEl.parentElement.addEventListener("animationend", function () {
    balanceEl.parentElement.classList.remove("shake");
  });
})();
