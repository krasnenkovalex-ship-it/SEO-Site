/* Restrained surface response; no scroll-jacking or motion on touch/reduced-motion. */
(() => {
  'use strict';
  const enabled = window.matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  let active = null, frame = 0, point = null;
  function reset() { if (active) { active.style.removeProperty('--glass-x'); active.style.removeProperty('--glass-y'); } active = null; point = null; }
  document.addEventListener('pointermove', e => {
    if (!enabled.matches) return;
    const card = e.target.closest('.material-card,.price-card');
    if (!card) { reset(); return; }
    if (card !== active) { reset(); active = card; }
    point = {x:e.clientX,y:e.clientY};
    if (!frame) frame=requestAnimationFrame(() => {
      frame=0;if (!active || !point || !enabled.matches) return;
      const r=active.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const clamp=v=>Math.max(0,Math.min(100,v));
      active.style.setProperty('--glass-x',clamp((point.x-r.left)/r.width*100).toFixed(1)+'%');
      active.style.setProperty('--glass-y',clamp((point.y-r.top)/r.height*100).toFixed(1)+'%');
    });
  },{passive:true});
  document.addEventListener('pointerout',e=>{if(active&&!active.contains(e.relatedTarget))reset()},{passive:true});
  enabled.addEventListener('change',()=>{if(!enabled.matches)reset()});
})();
