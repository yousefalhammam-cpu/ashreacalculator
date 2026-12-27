'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const html=read('app/index.html'),css=read('workspace-clarity.css'),js=read('app.js'),sw=read('sw.js');
assert(html.includes('workspace-clarity.css?v=20261227-noslop'));
assert(sw.includes("'./workspace-clarity.css'")&&sw.includes('aircalcpro-v46-workspace-clarity'));
assert(!read('index.html').includes('workspace-clarity.css')&&!read('pricing.html').includes('workspace-clarity.css'),'public pages unchanged');
assert(css.includes('@media screen')&&css.includes('@media(max-width:819px)')&&css.includes('@media(min-width:1200px)'));
for(const id of ['inp-vol','inp-len','inp-width','inp-height','inp-room-count','inp-ppl','inp-load-factor-preset','dev-list','workflow-calc-btn','vtr','vcfm','vbtu','vmkt','calc-workflow-card','clarity-results-panel','clarity-results-status']){
  assert.equal((html.match(new RegExp('id="'+id+'"','g'))||[]).length,1,id+' has exactly one source element');
}
assert(html.indexOf('class="card input-card room-card"')<html.indexOf('id="clarity-results-panel"'));
assert(html.includes('onclick="doCalc(false)"'));
assert(html.includes('id="results-mode-total" aria-pressed="true"'));
assert(js.includes("setAttribute('aria-current','page')")&&js.includes('renderClarityResultStatus'));
assert(js.includes("flash('vtr','—')")&&js.includes("flash('vbtu',totBTU.toLocaleString())"));
assert(js.includes("anchor.insertAdjacentElement('afterend', workflow)"),'preserve visual and reading order');
console.log('Workspace CSS, cache integration, localized navigation and preserved calculation controls passed.');
