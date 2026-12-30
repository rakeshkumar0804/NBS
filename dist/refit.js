// iOS Home Screen (standalone) can start portrait-sized and rotate to
// landscape without firing resize, leaving a canvas half the screen.
// Every renderer refits on all signals, with delayed retries while the
// viewport settles. Returns a dispose function.
export function watchRefit(fit){
 const refit=()=>[0,150,500].forEach(t=>setTimeout(fit,t));
 addEventListener('resize',refit);
 addEventListener('orientationchange',refit);
 addEventListener('pageshow',refit);
 visualViewport?.addEventListener('resize',refit);
 refit();
 return ()=>{
  removeEventListener('resize',refit);
  removeEventListener('orientationchange',refit);
  removeEventListener('pageshow',refit);
  visualViewport?.removeEventListener('resize',refit);
 };
}
