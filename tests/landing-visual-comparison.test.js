'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(root, 'landing.css'), 'utf8');
const js = fs.readFileSync(path.join(root, 'landing.js'), 'utf8');
assert(html.includes('class="hero-layout content-width"'));
assert(!html.includes('class="visual-comparison"'));
assert(html.indexOf('id="try"')<html.indexOf('id="workflow"'));
assert(html.indexOf('id="workflow"')<html.indexOf('id="comparison"'));
for(const id of ['flow-details','comparison','pricing-details']) assert(new RegExp('<details[^>]+id="'+id+'"').test(html));
assert.equal((html.match(/<details class="more-panel"/g)||[]).length,3);
assert.equal((html.match(/data-i18n="step(?:One|Two|Three|Four)"/g)||[]).length,4);
for(const asset of ['quotation-brand-20261226.jpg','quotation-pricing-brand-20261226.jpg']){
  assert(html.includes(asset));
  assert(fs.statSync(path.join(root,'assets/screenshots',asset)).size>10000);
}
for(const key of ['heroTitle','navCalculator','heroQuick','stepFour','flowSummary','tryIntro','quickScope','detailed','notTransferred']) assert(js.includes(key+':'),key+' must be translated');
assert(css.includes('.compact-landing .hero-layout'));
assert(html.includes('target="_blank" rel="noopener"'));
assert(html.includes('data-i18n="quickScope"'));
assert(html.indexOf('class="estimator-next"') > html.indexOf('id="quick-type-note"'));
console.log('Compact landing: calculator-first, bilingual four-step flow, optional details, actual screenshots.');
