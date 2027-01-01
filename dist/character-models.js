// Character identity metadata only. The procedural character bodies that
// used to live here are removed and are never shown anywhere — not in the
// lobby, not in TPP, not on AI enemies.
//
// Where each character's visible model comes from now:
//   OPERATOR lobby GLB (soldier.glb)      match: standard soldier model
//   WREN     lobby GLB (wren.glb)         match: wren.glb (see wren-model.js)
//   HUSH     lobby GLB (hush.glb)         match: standard soldier/enemy model
//   VOLT     lobby 2D artwork (no model)  match: standard soldier/enemy model
//   BRICK    lobby GLB (brick.glb)        match: standard soldier/enemy model
// WREN is the first in-match GLB; HUSH/BRICK join in matches only when
// their retarget step is done, VOLT when it has a model at all. Until
// then the standard soldier is the honest placeholder, never a
// procedural stand-in wearing their colours.
export const CHARACTER_LOOKS=Object.freeze({
 operator:Object.freeze({id:'operator',gender:'male',role:'Rifleman',height:1.80,accent:'#c86d42'}),
 wren:Object.freeze({id:'wren',gender:'female',role:'Tracker',height:1.70,accent:'#39d3c0'}),
 hush:Object.freeze({id:'hush',gender:'female',role:'Ghost',height:1.68,accent:'#9a7bff'}),
 volt:Object.freeze({id:'volt',gender:'male',role:'Engineer',height:1.76,accent:'#ffc233'}),
 brick:Object.freeze({id:'brick',gender:'male',role:'Heavy',height:1.88,accent:'#ff7a2f'})
});
export const lookFor=id=>CHARACTER_LOOKS[id]||CHARACTER_LOOKS.operator;
// Model source per surface: 'glb' = real model, 'art' = 2D artwork,
// 'soldier' = the pre-existing standard soldier/enemy model.
export const CHARACTER_MODELS=Object.freeze({
 operator:Object.freeze({lobby:'glb',match:'soldier'}),
 wren:Object.freeze({lobby:'glb',match:'glb'}),
 hush:Object.freeze({lobby:'glb',match:'soldier'}),
 volt:Object.freeze({lobby:'art',match:'soldier'}),
 brick:Object.freeze({lobby:'glb',match:'soldier'})
});
export const characterModelFor=(id,surface)=>CHARACTER_MODELS[id]?.[surface]||'soldier';
