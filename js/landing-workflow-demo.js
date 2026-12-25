/* A reversible, illustrative office example; never changes a project or quote. */
(function (root, factory) {
  'use strict';
  var api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root.document) api.mount(root);
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  function calculate(area, estimator, rooms, engine) {
    if ((area !== 20 && area !== 25) || !estimator || !engine || !rooms) return null;
    var result = estimator.estimate({area:area,height:2.8,people:2,watts:100,room:'r_office',installation:'split'}, rooms, engine);
    return result.ok ? {
      area:area, load:Math.round(result.calculation.totalBtuh), cfm:Math.round(result.calculation.supplyCfm),
      unitBtuh:result.unitBtuh, quantity:result.quantity, ratio:Math.min(1,result.calculation.totalBtuh/24000)
    } : null;
  }
  function mount(win) {
    var doc=win.document, panel=doc.getElementById('workflow-demo');
    if (!panel) return null;
    var controls=Array.from(panel.querySelectorAll('[data-flow-area]'));
    var rooms=(win.__AIRCALC_BOOT_DATA__||{}).ROOMS, estimator=win.AirCalcLandingEstimator, engine=win.AirCalcEngineering;
    var sample20=calculate(20,estimator,rooms,engine), sample25=calculate(25,estimator,rooms,engine);
    if (!sample20||!sample25) return null; // Controls stay disabled if the engine cannot load.
    var motion=typeof win.matchMedia==='function'?win.matchMedia('(prefers-reduced-motion: reduce)'):null;
    var active=20, animations=new Map();
    var format=function(n){return n.toLocaleString('en-US');};
    function write(id,value,animate) {
      var el=doc.getElementById(id);
      if(!el||el.textContent===value)return;
      var old=animations.get(el);
      if(old)old.cancel();
      el.textContent=value; // The accessible result always reflects the final value.
      if(animate&&!(motion&&motion.matches)&&typeof el.animate==='function') {
        var a=el.animate([{opacity:.65,transform:'translateY(4px)'},{opacity:1,transform:'translateY(0)'}],
          {duration:250,easing:'cubic-bezier(.22,.8,.2,1)'});
        animations.set(el,a);
        a.onfinish=function(){if(animations.get(el)===a)animations.delete(el);};
      }
    }
    function render(area,animate) {
      var sample=area===20?sample20:area===25?sample25:null;
      if(!sample)return false;
      active=area;
      controls.forEach(function(b){b.setAttribute('aria-pressed',String(Number(b.dataset.flowArea)===area));});
      write('flow-load',format(sample.load),animate);
      write('flow-cfm',format(sample.cfm),animate);
      write('flow-capacity',format(sample.unitBtuh),animate);
      write('flow-quote-unit',sample.quantity+' × '+format(sample.unitBtuh)+' BTU/h',animate);
      var fill=doc.getElementById('flow-meter-fill');
      fill.style.transform='scaleX('+sample.ratio+')';
      fill.style.setProperty('--flow-meter-percent',(sample.ratio*100)+'%');
      if(motion&&motion.matches){fill.style.transform='none';} // CSS sets width in reduced motion.
      if(animate) {
        var ar=doc.documentElement.lang!=='en';
        write('flow-demo-announcement',ar?
          'المساحة '+area+' متر مربع، حمل التبريد المبدئي '+format(sample.load)+' BTU/h، والسعة الاسمية المقترحة '+format(sample.unitBtuh)+' BTU/h.':
          'Area '+area+' square metres, preliminary cooling load '+format(sample.load)+' BTU/h, suggested nominal capacity '+format(sample.unitBtuh)+' BTU/h.',false);
      }
      return true;
    }
    controls.forEach(function(b){b.disabled=false;b.addEventListener('click',function(){var area=Number(b.dataset.flowArea);if(area!==active)render(area,true);});});
    if(motion&&typeof motion.addEventListener==='function')motion.addEventListener('change',function(){animations.forEach(function(a){a.cancel();});animations.clear();render(active,false);});
    render(active,false);
    return {render:render};
  }
  return {calculate:calculate,mount:mount};
});
