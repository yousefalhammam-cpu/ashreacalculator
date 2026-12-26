const assert=require('assert'),fs=require('fs'),path=require('path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
function luminance(hex){const rgb=hex.replace('#','').match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;}
function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
const pairs=[['primary','#09283d','#c0ff72'],['active navigation','#09283d','#38b6ff'],['blue text','#0b5b86','#ffffff'],['blue result','#0b5b86','#e6f5ff'],['light text','#23465c','#ffffff'],['light muted','#47687c','#f7fbfe'],['dark text','#e1f0fa','#10364e'],['dark muted','#b0d5ea','#0b5b86'],['light success','#21734c','#e9f5ed'],['light error','#b92d40','#fff0f2'],['dark success','#cff4de','#164c3d'],['dark error','#ffe3e7','#582f3a']];
pairs.forEach(([label,text,bg])=>assert(contrast(text,bg)>=4.5,label+': '+contrast(text,bg)));
for(const file of ['index.html','app/index.html','pricing.html'])assert(read(file).includes('./theme-palette.css?v=20261226-logo'));
assert(read('sw.js').includes("'./theme-palette.css'"));
const css=read('theme-palette.css');
assert(css.includes('--palette-sky:#38b6ff'));assert(css.includes('--palette-lime:#c0ff72'));
assert(read('manifest.webmanifest').includes('#09283d'));
assert(css.includes('body.light-theme'));assert(css.includes('body:not(.public-page)'));
assert(css.includes('@media print'));assert(css.includes('body .app-mobile-nav button[aria-current=page]'));
assert(css.includes('.desktop-nav-item:is(.on,.active) .desktop-nav-ico{color:#09283d'));
assert(css.includes('button[aria-current=page] svg{color:#09283d;stroke:#09283d'));
console.log('Reference palette integration, light/dark text and semantic status contrasts passed.');
