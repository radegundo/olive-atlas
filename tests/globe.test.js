'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { gunzipSync } = require('node:zlib');

const read = file => fs.readFileSync(path.join(__dirname, '..', file));
const geo = JSON.parse(gunzipSync(read('data/countries.json.gz')));
const points = Object.entries(geo).map(([id, { name, lat, lon }]) => ({
  id, name, lat, lon, size: id === 'ESP' ? 1 : 0.1, short: '1 t', color: '#ffc24c'
}));

// Exercise the real map and its bundled boundaries without a GPU or a DOM.
const window = {};
class Path2D {
  moveTo(x, y) { assert.ok(Number.isFinite(x) && Number.isFinite(y)); }
  lineTo(x, y) { this.moveTo(x, y); }
  closePath() {}
  arc(x, y, radius, from, to) {
    assert.ok(radius > 0 && Math.abs(from - to) <= Math.PI);
  }
}
vm.runInNewContext(read('app/globe.js').toString(), {
  window, Path2D, devicePixelRatio: 1,
  Image: class { decode() { return new Promise(() => {}); } },
  ResizeObserver: class { observe() {} }
});

function map() {
  const noop = () => {};
  const ctx = new Proxy({ measureText: text => ({ width: text.length * 7 }) },
    { get: (obj, key) => obj[key] ?? noop });
  const control = {
    addEventListener: noop,
    getContext: () => ctx,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 })
  };
  const host = { clientWidth: 960, clientHeight: 700, querySelector: () => control };
  const globe = new window.Globe(host, geo, noop);
  globe.update(points, 'ESP', 'heat');
  return globe;
}

test('countries can be inspected away from their markers without changing selection', () => {
  const globe = map();
  const pick = (lat, lon) => globe.countryAt(...globe.project(lat, lon))?.id;
  assert.equal(pick(29, 5), 'DZA');
  assert.equal(pick(40, -4), 'ESP');
  assert.equal(pick(39, -8), 'PRT');
  assert.equal(pick(38, -30), undefined);
  assert.equal(globe.pick(1, 1), undefined);
  assert.equal(globe.selected, 'ESP');
  const label = globe.heatLabels.find(box => box.o.id === 'ESP');
  assert.equal(globe.pick(label.x + 5, label.y + 5).id, 'ESP');
});

test('the same camera reuses paths across years, but rotation reveals new countries', () => {
  const globe = map();
  const original = globe.countryPaths();
  assert.ok(original.has('ESP'));
  assert.ok(!original.has('AUS'));
  globe.update(points, 'ESP', 'delta');
  assert.equal(globe.countryPaths(), original);
  globe.pos = { lon: 134, lat: -25, zoom: 1.3 };
  globe.render();
  assert.notEqual(globe.countryPaths(), original);
  assert.ok(!globe.countryPaths().has('ESP'));
  assert.equal(globe.countryAt(...globe.project(-25, 134)).id, 'AUS');
  assert.equal(globe.selected, 'ESP');
});

test('missing values remain inspectable but never get a coloured label', () => {
  const globe = map();
  globe.update(points.map(p => p.id === 'DZA' ? { ...p, color: null } : p), 'DZA', 'heat');
  assert.equal(globe.countryAt(...globe.project(29, 5)).id, 'DZA');
  assert.ok(!globe.heatLabels.some(box => box.o.id === 'DZA'));
});
