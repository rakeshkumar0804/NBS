// 3D agent on the lobby podium. Agents without a model keep the existing artwork.
import * as THREE from './vendor/three.module.js';
import {loadAgent,LOBBY_AGENTS} from './lobby-agents.js?v=44.1';
const wrap=document.getElementById('lobby-character-wrap'),art=wrap?.querySelector('img');
if(wrap&&art){
 const canvas=document.createElement('canvas');canvas.style.cssText='position:absolute;inset:0;width:100%;height:100%;z-index:1;touch-action:pan-y;cursor:grab';canvas.setAttribute('aria-hidden','true');art.after(canvas);
 wrap.querySelector('.character-hero-copy')?.style.setProperty('z-index','2');
 const renderer=new THREE.WebGLRenderer({canvas,alpha:true,antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
 const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(28,1,.1,30);cam.position.set(0,1.05,4.6);cam.lookAt(0,.9,0);
 scene.add(new THREE.HemisphereLight(0xffffff,0x554a40,2.2));const key=new THREE.DirectionalLight(0xffe8d0,2.5);key.position.set(2,3,4);scene.add(key);const rim=new THREE.DirectionalLight(0x6fa8ff,2.5);rim.position.set(-3,2,-3);scene.add(rim);
 const cache={};let current=null,wanted='',turn=0,drag=null;
 const picked=()=>document.querySelector('#lobby-characters [data-character][aria-pressed="true"],#lobby-characters [data-character][aria-checked="true"],#lobby-characters [data-character].active,#lobby-characters [data-character].selected')?.dataset.character||'operator';
 const show=on=>{canvas.style.display=on?'block':'none';for(const el of wrap.querySelectorAll('img,canvas'))if(el!==canvas)el.style.visibility=on?'hidden':'';};
 new MutationObserver(()=>show(canvas.style.display!=='none')).observe(wrap,{childList:true,subtree:true});
 async function sync(){
  const id=picked();if(id===wanted)return;wanted=id;
  if(current){scene.remove(current);current=null;}turn=0;
  const has=id in LOBBY_AGENTS;show(has);
  if(!has)return;
  try{const g=await(cache[id]??=loadAgent(id));if(wanted!==id)return;current=g;scene.add(g);}
  catch(e){console.warn('Lobby model failed',id,e);show(false);}
 }
 new MutationObserver(sync).observe(document.getElementById('lobby-characters')||document.body,{subtree:true,childList:true,attributes:true});
 canvas.addEventListener('pointerdown',e=>{drag=e.clientX;canvas.setPointerCapture(e.pointerId);});
 canvas.addEventListener('pointermove',e=>{if(drag!==null){turn+=(e.clientX-drag)*.012;drag=e.clientX;}});
 canvas.addEventListener('pointerup',()=>drag=null);canvas.addEventListener('pointercancel',()=>drag=null);
 const calm=matchMedia('(prefers-reduced-motion: reduce)');
 renderer.setAnimationLoop(t=>{
  const w=wrap.clientWidth,h=wrap.clientHeight;if(!w||!h||!wrap.offsetParent||!current)return;
  if(canvas.width!==Math.floor(w*renderer.getPixelRatio())||canvas.height!==Math.floor(h*renderer.getPixelRatio())){renderer.setSize(w,h,false);cam.aspect=w/h;cam.updateProjectionMatrix();}
  current.rotation.y=turn+((calm.matches||document.body.classList.contains('reduced-motion')||document.body.classList.contains('lobby-reduced'))?0:Math.sin(t/1800)*.12);renderer.render(scene,cam);
 });
 sync();
}
