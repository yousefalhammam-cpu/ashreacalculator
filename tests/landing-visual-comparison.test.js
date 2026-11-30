'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'landing.css'), 'utf8');
const js = fs.readFileSync(path.join(root, 'landing.js'), 'utf8');
assert(html.indexOf('class="visual-comparison"') < html.indexOf('id="try"'));
assert.equal((html.match(/class="workflow-example /g)||[]).length,2);
for(const asset of ['traditional-workflow.jpg','quotation-current-20261129.jpg']) {
  assert(html.includes(asset));
  assert(fs.statSync(path.join(root,'assets/screenshots',asset)).size>10000);
}
for(const key of ['visualTitle','traditionalTitle','platformTitle','platformPointOne','traditionalCaption'])
  assert(js.includes(key+':'),key+' must be translated');
assert(css.includes('.visual-columns{grid-template-columns:1fr'));
assert(html.includes('target="_blank" rel="noopener"'));
assert(html.includes('data-i18n="quickScope"'));
assert(html.includes('class="estimator-next"'));
assert(html.indexOf('class="estimator-next"') > html.indexOf('id="quick-type-note"'));
for(const key of ['tryIntro','quickScope','nextTitle','nextDescription'])
  assert(js.includes(key+':'),key+' must be translated');
console.log('Landing comparison: above estimator, two real image assets, bilingual copy and mobile layout passed.');
