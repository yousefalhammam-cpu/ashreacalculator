const assert=require('assert'),fs=require('fs'),path=require('path');
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
function luminance(hex){const rgb=hex.replace('#','').match(/../g).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;}
function contrast(a,b){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
const pairs=[['primary','#002233','#ddff55'],['light text','#244354','#ffffff'],['light muted','#536b7c','#f3f7fa'],['dark text','#d8e6ef','#0b3043'],['dark muted','#b2cbdc','#11425d'],['light success','#21734c','#e9f5ed'],['light error','#b92d40','#fff0f2'],['dark success','#cff4de','#164c3d'],['dark error','#ffe3e7','#582f3a']];
pairs.forEach(([label,text,bg])=>assert(contrast(text,bg)>=4.5,label+': '+contrast(text,bg)));
for(const file of ['index.html','app/index.html','pricing.html'])assert(read(file).includes('./theme-palette.css?v=20261129a'));
assert(read('sw.js').includes("'./theme-palette.css'"));
const css=read('theme-palette.css');
assert(css.includes('body.light-theme'));assert(css.includes('body:not(.public-page)'));
assert(css.includes('@media print'));assert(css.includes('body .app-mobile-nav button[aria-current=page]'));
assert(css.includes('.desktop-nav-item:is(.on,.active) .desktop-nav-ico{color:#002233'));
assert(css.includes('button[aria-current=page] svg{color:#002233;stroke:#002233'));
console.log('Reference palette integration, light/dark text and semantic status contrasts passed.');
