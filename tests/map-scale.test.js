'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { scale, difference } = require('../app/map-scale.js');

for (const metric of ['fruit_t', 'harvested_ha', 'yield_kg_ha', 'oil_t']) {
  test(metric + ' has stable, distinct bands for positive amounts, zero and missing data', () => {
    const { color, colors, breaks, zero } = scale(metric);
    assert.equal(colors.length, breaks.length + 1);
    assert.equal(new Set([...colors, zero]).size, colors.length + 1);
    for (const empty of [null, undefined, '', NaN, Infinity]) assert.equal(color(empty), null);
    assert.equal(color(0), zero);
    assert.equal(color(0.01), colors[0]);
    breaks.forEach((cut, i) => {
      assert.equal(color(cut - 0.01), colors[i]);
      assert.equal(color(cut), colors[i + 1]);
    });
  });
  test(metric + ' shows equal and opposite changes on opposite sides of zero', () => {
    const { color, colors, breaks, zero } = scale(metric, true);
    const [, , centre, small, large] = breaks;
    assert.equal(centre, 0);
    assert.deepEqual(breaks, [-large, -small, 0, small, large]);
    assert.deepEqual([-large, -small, -0.01, 0.01, small, large].map(color), colors);
    assert.equal(color(null), null);
    assert.equal(color(0), zero);
    assert.equal(color(-0), zero);
    assert.ok(!colors.includes(zero));
  });
}

test('a change needs two readings and preserves reported zeroes', () => {
  assert.equal(difference(null, 3), null);
  assert.equal(difference(3, null), null);
  assert.equal(difference(0, 0), 0);
  assert.equal(difference(0, 4), -4);
  assert.equal(difference(4, 0), 4);
  assert.equal(difference(2.28, 2.25), 0.03);
  assert.equal(difference(8310250, 5101010), 3209240);
});

test('fruit scale distinguishes Spain, Türkiye, Portugal and Algeria in 2024', () => {
  const { color } = scale('fruit_t');
  assert.equal(new Set([8310250, 3750000, 1340820, 913242.78].map(color)).size, 4);
});
