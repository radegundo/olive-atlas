'use strict';

// Class breaks stay fixed as the year changes. Only the displayed measure
// changes the scale. Annual changes are absolute differences in the same unit.
const MapScale = (() => {
  const limits = {
    fruit_t:      [10000, 100000, 500000, 1000000, 2000000, 4000000],
    harvested_ha: [1000, 10000, 50000, 250000, 500000, 1500000],
    yield_kg_ha:  [500, 1000, 2000, 3000, 5000, 10000],
    oil_t:        [1000, 10000, 50000, 100000, 250000, 500000]
  };
  const changeLimits = {
    fruit_t: [25000, 250000],
    harvested_ha: [2000, 20000],
    yield_kg_ha: [250, 1000],
    oil_t: [5000, 50000]
  };
  const harvest = ['#435a94', '#297fb0', '#1bb1b1', '#79d297', '#d2ea70', '#ffc24c', '#ff7541'];
  const changes = ['#f35c40', '#ff985c', '#e9c2a3', '#8ccdc1', '#35ca98', '#c4f657'];
  const zero = '#677182';

  function scale(metric, change = false) {
    const [low, high] = changeLimits[metric];
    const breaks = change ? [-high, -low, 0, low, high] : limits[metric];
    const colors = change ? changes : harvest;

    function color(amount) {
      if (!Number.isFinite(amount)) return null;
      if (amount === 0) return zero;
      if (change) {
        const magnitude = Math.abs(amount);
        const band = magnitude < low ? 0 : magnitude < high ? 1 : 2;
        return changes[amount < 0 ? 2 - band : 3 + band];
      }
      return harvest[breaks.filter(limit => amount >= limit).length];
    }
    return { breaks, colors, zero, color };
  }

  function difference(now, previous) {
    if (!Number.isFinite(now) || !Number.isFinite(previous)) return null;
    // The source series have at most two decimal places. Remove subtraction
    // noise so a value exactly at a class boundary lands on the correct side.
    return Math.round((now - previous) * 100) / 100;
  }

  return { scale, difference };
})();

if (typeof module !== 'undefined') module.exports = MapScale;
