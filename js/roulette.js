(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.Roulette = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  // European wheel, clockwise from zero. The pointer sits at the top.
  var WHEEL = [
    0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10,
    5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26,
  ];

  var REDS = {
    1: 1, 3: 1, 5: 1, 7: 1, 9: 1, 12: 1, 14: 1, 16: 1, 18: 1, 19: 1, 21: 1,
    23: 1, 25: 1, 27: 1, 30: 1, 32: 1, 34: 1, 36: 1,
  };

  var SLICE = 360 / 37;

  function isRed(n) {
    return Boolean(REDS[n]);
  }

  function colorOf(n) {
    if (n === 0) return "green";
    return isRed(n) ? "red" : "black";
  }

  function describe(n) {
    if (n === 0) return "зеро";
    var color = isRed(n) ? "красное" : "чёрное";
    var parity = n % 2 === 0 ? "чёт" : "нечёт";
    return color + ", " + parity;
  }

  function wins(key, n) {
    if (!Number.isInteger(n) || n < 0 || n > 36) return false;
    if (key === "n:" + n) return true;
    if (n === 0) return false;
    if (key === "red") return isRed(n);
    if (key === "black") return !isRed(n);
    if (key === "even") return n % 2 === 0;
    if (key === "odd") return n % 2 === 1;
    if (key === "low") return n <= 18;
    if (key === "high") return n >= 19;
    if (key === "d:1") return n <= 12;
    if (key === "d:2") return n >= 13 && n <= 24;
    if (key === "d:3") return n >= 25;
    if (key === "c:1") return n % 3 === 1;
    if (key === "c:2") return n % 3 === 2;
    if (key === "c:3") return n % 3 === 0;
    return false;
  }

  // Total return multiple, stake included. Straight 35:1 → 36.
  function payoutMultiple(key) {
    if (typeof key === "string" && key.indexOf("n:") === 0) return 36;
    if (typeof key === "string" && (key.indexOf("d:") === 0 || key.indexOf("c:") === 0)) return 3;
    return 2;
  }

  function isValidKey(key) {
    if (key === "red" || key === "black" || key === "even" || key === "odd" || key === "low" || key === "high") {
      return true;
    }
    var number = /^n:(\d+)$/.exec(key);
    if (number) {
      var n = Number(number[1]);
      return n >= 0 && n <= 36;
    }
    return /^[dc]:[123]$/.test(key);
  }

  function angleForPocket(index) {
    return -index * SLICE;
  }

  // Clockwise landing angle, at least `minTurns` full revolutions past `startDeg`.
  function rotationForPocket(index, startDeg, minTurns) {
    var start = Number.isFinite(startDeg) ? startDeg : 0;
    var turns = minTurns > 0 ? minTurns : 0;
    var end = angleForPocket(index);
    var minEnd = start + 360 * turns;
    while (end < minEnd + 1) end += 360;
    return end;
  }

  function pocketIndexFromRotation(deg) {
    var n = ((deg % 360) + 360) % 360;
    var i = Math.round(-n / SLICE);
    i = ((i % 37) + 37) % 37;
    return i;
  }

  function settle(bets, n) {
    var staked = 0;
    var returned = 0;
    for (var i = 0; i < bets.length; i++) {
      var key = bets[i][0];
      var amount = bets[i][1];
      staked += amount;
      if (wins(key, n)) returned += amount * payoutMultiple(key);
    }
    return { staked: staked, returned: returned, net: returned - staked };
  }

  return {
    WHEEL: WHEEL,
    SLICE: SLICE,
    isRed: isRed,
    colorOf: colorOf,
    describe: describe,
    wins: wins,
    payoutMultiple: payoutMultiple,
    isValidKey: isValidKey,
    angleForPocket: angleForPocket,
    rotationForPocket: rotationForPocket,
    pocketIndexFromRotation: pocketIndexFromRotation,
    settle: settle,
  };
});
