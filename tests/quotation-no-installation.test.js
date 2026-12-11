'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const html = read('app/index.html');
const source = read('app.js');
const dropdown = html.match(/<select\b[^>]*\bid="qs-inst"[^>]*>[\s\S]*?<\/select>/)[0];
assert.match(dropdown, /onchange="qsPersist\(\)"/);
assert.match(dropdown, /<option\b[^>]*id="qs-inst-zero"[^>]*value="0"/);
assert.match(dropdown, /<option\s+value="10"\s+selected>/);
assert.match(source, /'qs-inst-zero':'qsinstzero'/);
assert.match(source, /qsinstzero:'بدون تركيب \(0%\)'/);
assert.match(source, /qsinstzero:'No installation \(0%\)'/);

const local = new Map();
const ctx = {
  vatOn: true, instPct: 10, qsValidity: 14, qsNotes: '',
  lang: 'en', UT_LABELS_AR: {}, UT_LABELS_EN: {}, bundleOn: false,
  getRoomModeQuoteTotals: () => ({ subtotal: 1000, totalQty: 1 }),
  quotationRiyalSymbol: () => 'SAR', refreshGrandTotal() {},
  localStorage: { getItem: key => local.get(key) ?? null, setItem: (key, value) => local.set(key, value) }
};
ctx.window = ctx;
ctx.console = console;
const fields = {
  'qs-inst': { value: '0' },
  'qs-validity': { value: '14' },
  'vat-tog': { classList: { contains: () => true, add() {}, remove() {} } }
};
ctx.G = id => fields[id];
vm.createContext(ctx);
vm.runInContext(read('js/core/storage.js'), ctx);
for (const name of ['qsPersist', 'applyQSState', 'getInstallationPercent', 'invCommon']) {
  const fn = source.match(new RegExp('function ' + name + '\\([^]*?\\n\\}'));
  assert.ok(fn, name);
  vm.runInContext(fn[0], ctx);
}
ctx.qsPersist();
assert.equal(ctx.AppStorage.restoreQuoteSettings().instPct, 0);
fields['qs-inst'].value = '10';
ctx.instPct = ctx.AppStorage.restoreQuoteSettings().instPct;
ctx.applyQSState();
assert.equal(fields['qs-inst'].value, '0');
const invoice = ctx.invCommon();
assert.equal(invoice.instAmt, 0);
assert.equal(invoice.vatAmt, 150);
assert.equal(invoice.grand, 1150);
