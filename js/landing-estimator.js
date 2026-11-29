(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.AirCalcLandingEstimator = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  var sizes = [9000, 12000, 18000, 24000, 30000, 36000, 42000, 48000, 60000];
  var roomIds = ['r_residential', 'r_office', 'r_retail'];
  var types = ['split', 'cassette', 'ducted'];
  function estimate(input, rooms, engine) {
    input = input || {};
    var limits = { area: [4, 500], height: [2, 6], people: [0, 100], watts: [0, 20000] };
    var errors = [];
    Object.keys(limits).forEach(function (key) {
      var value = input[key];
      if (typeof value !== 'number' || !Number.isFinite(value) || value < limits[key][0] || value > limits[key][1] || (key === 'people' && !Number.isInteger(value))) errors.push(key);
    });
    if (roomIds.indexOf(input.room) < 0) errors.push('room');
    if (types.indexOf(input.installation) < 0) errors.push('installation');
    if (errors.length) return { ok: false, errors: errors };
    var room = rooms && rooms[input.room];
    if (!room || !Number.isFinite(room.factor) || room.factor <= 0 || !engine || typeof engine.calculateGeneralRoom !== 'function') return { ok: false, errors: ['engine'] };
    var deviceBtuh = engine.wattsToBtuh(input.watts);
    var result = engine.calculateGeneralRoom({
      volumeM3: input.area * input.height,
      loadFactorBtuhPerM3: room.factor,
      peopleCount: input.people,
      deviceLoadBtuh: deviceBtuh
    });
    if (!result.ok || !Number.isFinite(result.totalBtuh) || result.totalBtuh <= 0) return { ok: false, errors: ['engine'] };
    // This is a nominal planning size, not a manufacturer model selection.
    var quantity = Math.max(1, Math.ceil(result.totalBtuh / sizes[sizes.length - 1]));
    var perUnit = sizes.find(function (size) { return size * quantity >= result.totalBtuh; });
    return { ok: true, calculation: result, type: input.installation, quantity: quantity, unitBtuh: perUnit, selectedBtuh: quantity * perUnit, factor: room.factor, volume: input.area * input.height };
  }
  return { estimate: estimate };
});
