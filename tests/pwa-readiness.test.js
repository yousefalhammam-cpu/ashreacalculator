'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const manifest = JSON.parse(read('manifest.webmanifest'));
assert.equal(manifest.id, '/ashreacalculator/', 'preserve installed app identity');
assert.equal(manifest.scope, './');
assert.equal(manifest.display, 'standalone');
for (const size of [192, 512]) {
  const icon = manifest.icons.find(i => i.sizes === size + 'x' + size);
  const png = fs.readFileSync(path.join(root, icon.src));
  assert.equal(png.readUInt32BE(16), size);
  assert.equal(png.readUInt32BE(20), size);
}
for (const shot of manifest.screenshots) assert(fs.existsSync(path.join(root, shot.src)));
for (const file of ['app.js', 'modules/pdf.js']) {
  assert(!/https:\/\/[^'"]+(?:html2canvas|jspdf|xlsx)[^'"]+\.js/.test(read(file)), 'exports must load local libraries');
}
const listeners = {}, deleted = [];
let ready;
const context = {URL, Response, self:{location:{origin:'https://aircalcpro.com'},addEventListener:(name,fn)=>listeners[name]=fn,clients:{claim:async()=>{}}},
  caches:{keys:async()=>['aircalcpro-old','unrelated-cache'],delete:async name=>deleted.push(name),open:async()=>({match:async()=>new Response('cached')})}};
vm.runInNewContext(read('sw.js'), context);
(async()=>{
  let work;
  listeners.activate({waitUntil:p=>work=p});await work;
  assert.deepEqual(deleted,['aircalcpro-old']);
  listeners.message({data:{type:'PWA_STATUS'},ports:[{postMessage:value=>ready=value}],waitUntil:p=>work=p});await work;
  assert.equal(ready.ready,true);
  for (const request of [
    {url:'https://aircalcpro.com/api/projects',method:'GET'},
    {url:'https://aircalcpro.com/private.json',method:'GET',headers:new Headers({Authorization:'Bearer test'})}
  ]) listeners.fetch({request,respondWith:()=>assert.fail('private responses must not be cached')});
  console.log('PWA readiness: identity, icons, local exports, cache status and private-request exclusions passed.');
})().catch(err=>{console.error(err);process.exitCode=1;});
