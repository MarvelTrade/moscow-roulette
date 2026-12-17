var assert = require("assert");
var R = require("../js/roulette.js");

assert.strictEqual(R.WHEEL.length, 37);
assert.strictEqual(new Set(R.WHEEL).size, 37);
for (var n = 0; n <= 36; n++) assert.ok(R.WHEEL.indexOf(n) !== -1);

var reds = 0;
for (var i = 1; i <= 36; i++) if (R.isRed(i)) reds += 1;
assert.strictEqual(reds, 18);
assert.strictEqual(R.colorOf(0), "green");
assert.strictEqual(R.colorOf(32), "red");
assert.strictEqual(R.colorOf(15), "black");

assert.strictEqual(R.wins("n:0", 0), true);
assert.strictEqual(R.wins("red", 0), false);
assert.strictEqual(R.wins("black", 0), false);
assert.strictEqual(R.wins("even", 0), false);
assert.strictEqual(R.wins("odd", 0), false);
assert.strictEqual(R.wins("low", 0), false);
assert.strictEqual(R.wins("high", 0), false);
assert.strictEqual(R.wins("d:1", 0), false);
assert.strictEqual(R.wins("c:1", 0), false);

assert.strictEqual(R.wins("red", 19), true);
assert.strictEqual(R.wins("black", 19), false);
assert.strictEqual(R.wins("odd", 19), true);
assert.strictEqual(R.wins("even", 18), true);
assert.strictEqual(R.wins("low", 18), true);
assert.strictEqual(R.wins("high", 19), true);
assert.strictEqual(R.wins("d:1", 12), true);
assert.strictEqual(R.wins("d:2", 12), false);
assert.strictEqual(R.wins("d:2", 13), true);
assert.strictEqual(R.wins("d:3", 36), true);
assert.strictEqual(R.wins("c:1", 1), true);
assert.strictEqual(R.wins("c:1", 34), true);
assert.strictEqual(R.wins("c:2", 2), true);
assert.strictEqual(R.wins("c:2", 35), true);
assert.strictEqual(R.wins("c:3", 3), true);
assert.strictEqual(R.wins("c:3", 36), true);
assert.strictEqual(R.wins("c:3", 35), false);

assert.strictEqual(R.payoutMultiple("n:17"), 36);
assert.strictEqual(R.payoutMultiple("red"), 2);
assert.strictEqual(R.payoutMultiple("d:2"), 3);
assert.strictEqual(R.payoutMultiple("c:1"), 3);

assert.strictEqual(R.isRed(17), false);
assert.strictEqual(R.isRed(32), true);

var round = R.settle(
  [
    ["n:32", 100],
    ["red", 100],
  ],
  32
);
assert.strictEqual(round.staked, 200);
assert.strictEqual(round.returned, 3800);
assert.strictEqual(round.net, 3600);

var blackHit = R.settle(
  [
    ["n:17", 100],
    ["red", 100],
  ],
  17
);
assert.strictEqual(blackHit.returned, 3600);
assert.strictEqual(blackHit.net, 3400);

var zero = R.settle(
  [
    ["n:0", 50],
    ["red", 100],
  ],
  0
);
assert.strictEqual(zero.returned, 50 * 36);
assert.strictEqual(zero.net, 1650);

assert.strictEqual(R.isValidKey("n:0"), true);
assert.strictEqual(R.isValidKey("n:36"), true);
assert.strictEqual(R.isValidKey("n:37"), false);
assert.strictEqual(R.isValidKey("d:4"), false);
assert.strictEqual(R.isValidKey("low"), true);

var starts = [-720, -97.3, -10, 0, 20, 400.5, 3600];
for (var p = 0; p < 37; p++) {
  assert.strictEqual(R.pocketIndexFromRotation(R.angleForPocket(p)), p);
  for (var s = 0; s < starts.length; s++) {
    var landed = R.rotationForPocket(p, starts[s], 6);
    assert.ok(landed > starts[s] + 360 * 6);
    assert.strictEqual(R.pocketIndexFromRotation(landed), p, "pocket " + p + " from " + starts[s]);
  }
}

console.log("logic ok");
