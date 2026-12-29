// iOS Safari keeps its bars on screen in a normal tab. Adding NBS to the
// Home Screen launches it standalone (with the manifest + apple meta tags),
// which is the only real full screen on iPhone. Hint lives in pause panels.
export const HOME_SCREEN_HINT_KEY='kinetic-home-screen-hint-v1';
export const PAUSE_PANEL_IDS=['pause-panel','story-panel','frontline-session-panel','duel-panel','combat-session-panel'];

export function isIosSafari({userAgent='',platform='',maxTouchPoints=0}={}){
 const ios=/iPhone|iPad|iPod/.test(userAgent)||(platform==='MacIntel'&&maxTouchPoints>1);
 if(!ios)return false;
 // Add to Home Screen is a Safari flow; other iOS browsers wrap WebKit
 // but hide it behind their own menus, so do not promise it there.
 if(/CriOS|FxiOS|EdgiOS|OPiOS/.test(userAgent))return false;
 return /Safari/.test(userAgent);
}
export function shouldShowHomeScreenHint({touch=false,userAgent='',platform='',maxTouchPoints=0,standalone=false,dismissed=false}={}){
 if(!touch||standalone||dismissed)return false;
 return isIosSafari({userAgent,platform,maxTouchPoints});
}
export function installHomeScreenHint(doc=globalThis.document,win=globalThis.window){
 if(!doc||!win)return false;
 let dismissed=false;
 try{dismissed=win.localStorage?.getItem(HOME_SCREEN_HINT_KEY)==='dismissed';}catch{}
 const standalone=win.navigator?.standalone===true||!!win.matchMedia?.('(display-mode: standalone)').matches||!!win.matchMedia?.('(display-mode: fullscreen)').matches;
 const touch=!!win.matchMedia?.('(pointer: coarse)').matches||'ontouchstart'in win;
 if(!shouldShowHomeScreenHint({touch,userAgent:win.navigator?.userAgent||'',platform:win.navigator?.platform||'',maxTouchPoints:win.navigator?.maxTouchPoints||0,standalone,dismissed}))return false;
 let added=0;
 for(const id of PAUSE_PANEL_IDS){
  const panel=doc.getElementById(id);
  if(!panel||panel.querySelector('.home-screen-hint'))continue;
  const hint=doc.createElement('div');
  hint.className='home-screen-hint';
  const text=doc.createElement('p');
  text.textContent='Full screen: tap Share, then “Add to Home Screen”. Opening NBS from there hides the Safari bars.';
  const close=doc.createElement('button');
  close.type='button';close.className='home-screen-hint-close';close.textContent='×';
  close.setAttribute('aria-label','Dismiss full screen hint');
  close.addEventListener('click',()=>{
   try{win.localStorage?.setItem(HOME_SCREEN_HINT_KEY,'dismissed');}catch{}
   for(const el of doc.querySelectorAll('.home-screen-hint'))el.remove();
  });
  hint.append(text,close);
  panel.append(hint);
  added++;
 }
 return added>0;
}
