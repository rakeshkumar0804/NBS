// First-contact onboarding hint: shown once, only to a brand-new player, the
// first time an enemy fully alerts on them. Returning players and repeat
// runs never see it; the seen flag lives in its own kinetic-* key and never
// touches existing saves.
export const FIRST_CONTACT_HINT_KEY='kinetic-first-contact-hint-v1';
export function firstContactMessage({touch=false}={}){
 return touch
  ?'CONTACT · AIM TO ZOOM · PEEK◀ ▶ FROM COVER · RUN TO SPRINT'
  :'CONTACT · RIGHT-CLICK TO AIM · Q / E PEEK FROM COVER · SHIFT TO SPRINT';
}
// contact: an enemy has fully alerted (alert>=1) or the player took damage.
// Anything unknown (missing returning flag, seen flag unreadable) skips the
// hint rather than nagging a player who may already know the game.
export function shouldShowFirstContact({seen=false,returning=true,contact=false,eligibleMode=false}={}){
 return eligibleMode&&contact&&!seen&&returning===false;
}
