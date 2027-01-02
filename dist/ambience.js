// Shared world ambience: gradient sky dome with drifting clouds and a sun
// glow, image-based fill light from the same palette, wind-blown dust/pollen
// motes and waving cloth. Everything is one draw call per system, animated
// in shaders from a single time uniform — no per-frame CPU work or
// allocations. Builders opt in per map; Substation never calls this module,
// so its lighting is untouched. Quality scales particle counts and drops
// the environment fill on low.
export const AMBIENCE_FRACTION={high:1,balanced:.55,low:.22};
export const ambienceCount=(quality,max)=>Math.max(0,Math.round(max*(AMBIENCE_FRACTION[quality]??.55)));

// Subtle mains flicker for practical lamps: ±2% shimmer with a rare brief
// dip. Pure and deterministic so tests can bound it.
export function lampFlicker(time,seed=0){
 const shimmer=Math.sin(time*23.7+seed*17.3)*.011+Math.sin(time*7.1+seed*5.7)*.009;
 const dip=Math.min(.2,Math.max(0,Math.sin(time*.9+seed*2.3)-.985)*16);
 return 1+shimmer-dip;
}
// Smooth aviation-beacon blink, 0..1.
export const beaconPulse=(time,seed=0)=>Math.pow(.5+.5*Math.sin(time*2.2+seed),3);

// Effective ambience time that freezes while motion is off (reduced motion,
// menus, lobby captures) instead of jumping when it resumes.
export function ambienceClock(){
 let offset=0,last=0,started=false;
 return{ tick(time,motion=true){
  if(!started){started=true;offset=time;}
  if(!motion){offset=time-last;return last;}
  last=time-offset;return last;
 }};
}

const SKY_VERT=`varying vec3 vDir;void main(){vDir=position;vec4 mv=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*mv;}`;
const SKY_FRAG=`
varying vec3 vDir;
uniform vec3 uTop,uHorizon,uGround,uSunColor,uCloudColor,uSunDir;
uniform float uTime,uCloudAmount,uStars,uCloudDetail;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.,1.)),f.x),f.y);}
void main(){
 vec3 d=normalize(vDir);float h=d.y;
 vec3 col=h>=0.0?mix(uHorizon,uTop,pow(smoothstep(0.0,.72,h),.8)):mix(uHorizon,uGround,smoothstep(0.0,-.28,h));
 // Horizon haze band keeps distant geometry seated in the sky colour.
 col=mix(col,uHorizon,exp(-abs(h)*7.0)*.45);
 vec2 p=d.xz/(.24+max(h,0.0))*2.6+vec2(uTime*.006,uTime*.0022);
 float n=noise(p)*.58;
 if(uCloudDetail>.25)n+=noise(p*2.13+7.0)*.27; // balanced+: 2nd octave
 if(uCloudDetail>.75)n+=noise(p*4.31+13.0)*.15; // high only: 3rd octave; low skips both
 float clouds=smoothstep(.46,.72,n)*smoothstep(.015,.2,h)*uCloudAmount;
 col=mix(col,uCloudColor,clouds*.82);
 float sunAmount=max(dot(d,normalize(uSunDir)),0.0);
 col+=uSunColor*(pow(sunAmount,340.1)*1.6+pow(sunAmount,26.0)*.34+pow(sunAmount,5.0)*.10)*(1.0-clouds*.75);
 if(uStars>0.0){vec2 sp=floor(d.xz/(.3+max(h,0.0))*90.0);float star=step(.997,hash(sp))*smoothstep(.25,.75,h);col+=vec3(.9,.95,1.0)*star*uStars*(.6+.4*sin(uTime*2.0+hash(sp+4.0)*40.1));}
 gl_FragColor=vec4(col,1.0);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

// Equirect gradient matching the sky palette, used as scene.environment so
// standard materials pick up sky/ground bounce and a sun highlight. This is
// the cheap stand-in for a PMREM capture (builders have no renderer).
function environmentTexture(THREE,{top,horizon,ground,sunColor,sunDir}){
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=128;
 const ctx=canvas.getContext('2d'),g=ctx.createLinearGradient?.(0,0,0,128);
 if(g?.addColorStop){g.addColorStop(0,top);g.addColorStop(.48,horizon);g.addColorStop(.55,horizon);g.addColorStop(1,ground);}
 ctx.fillStyle=g||horizon;ctx.fillRect?.(0,0,256,128);
 const len=Math.hypot(...sunDir)||1,az=Math.atan2(sunDir[0]/len,sunDir[2]/len),
  x=(az/(Math.PI*2)+.5)*256,y=(.5-Math.asin(Math.max(-1,Math.min(1,sunDir[1]/len)))/Math.PI)*128,
  sun=ctx.createRadialGradient?.(x,y,0,x,y,34);
 if(sun?.addColorStop){sun.addColorStop(0,sunColor);sun.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=sun;ctx.fillRect?.(x-34,y-34,68,68);}
 const tex=new THREE.CanvasTexture(canvas);
 tex.mapping=THREE.EquirectangularReflectionMapping;tex.colorSpace=THREE.SRGBColorSpace;
 return tex;
}

export function buildSky(THREE,scene,palette){
 const {top,horizon,ground,sunColor='#ffd9a8',cloudColor='#5a6a72',sunDir=[-.6,.4,.4],
  cloudAmount=.45,stars=0,envIntensity=.4,radius=210}=palette;
 const uniforms={uTop:{value:new THREE.Color(top)},uHorizon:{value:new THREE.Color(horizon)},
  uGround:{value:new THREE.Color(ground)},uSunColor:{value:new THREE.Color(sunColor)},
  uCloudColor:{value:new THREE.Color(cloudColor)},uSunDir:{value:new THREE.Vector3(...sunDir)},
  uTime:{value:0},uCloudAmount:{value:cloudAmount},uStars:{value:stars},uCloudDetail:{value:1}};
 const material=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms,
  vertexShader:SKY_VERT,fragmentShader:SKY_FRAG});
 const env=environmentTexture(THREE,palette);
 // Park the env texture on the sky material so the lobby preview's
 // material-disposal traverse frees it with everything else.
 material.map=env;
 scene.environment=env;scene.environmentIntensity=envIntensity;
 const mesh=new THREE.Mesh(new THREE.SphereGeometry(radius,32,16),material);
 mesh.name='ambience-sky';mesh.renderOrder=-10;mesh.frustumCulled=false;scene.add(mesh);
 return{mesh,
  update(time,camera){uniforms.uTime.value=time;if(camera)mesh.position.copy(camera.position);},
  setQuality(quality){
   // Low drops image-based fill (one shader recompile on a settings
   // change) and the finer cloud octaves; the dome itself stays.
   scene.environment=quality==='low'?null:env;
   uniforms.uCloudDetail.value=quality==='low'?0:quality==='balanced'?.5:1;
  }};
}

const MOTES_VERT=`
attribute float aSeed;
uniform float uTime,uSize;
uniform vec3 uMin,uSize3,uWind;
varying float vFade,vSeed;
void main(){
 vec3 p=position+uWind*uTime;
 p.y+=sin(uTime*(.25+aSeed*.4)+aSeed*43.5)*.35;
 p=uMin+mod(p-uMin,uSize3);
 vec4 mv=modelViewMatrix*vec4(p,1.0);
 float dist=max(.1,-mv.z);
 vFade=smoothstep(1.2,4.0,dist)*(1.0-smoothstep(46.0,78.0,dist));
 vSeed=aSeed;
 gl_PointSize=clamp(uSize*16.0/dist,1.0,6.0);
 gl_Position=projectionMatrix*mv;
}`;
const MOTES_FRAG=`
uniform vec3 uColor;uniform float uOpacity,uTime;
varying float vFade,vSeed;
void main(){
 float d=length(gl_PointCoord-.5);
 float alpha=smoothstep(.5,.08,d)*uOpacity*vFade*(.65+.35*sin(uTime*(.7+vSeed)+vSeed*61.0));
 if(alpha<.004)discard;
 gl_FragColor=vec4(uColor,alpha);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;

// One Points draw of drifting motes (dust, mist or pollen by palette).
// Positions wrap inside the arena bounds in the vertex shader.
export function buildMotes(THREE,scene,{count=360,bounds={x:48,z:52,y0:.2,y1:7},
 color='#f2ddba',size=2,opacity=.16,wind=[.55,.015,.22],seed=7}={}){
 let s=seed>>>0;const rand=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
 const positions=new Float32Array(count*3),seeds=new Float32Array(count);
 for(let i=0;i<count;i++){
  positions[i*3]=(rand()-.5)*bounds.x*2;
  positions[i*3+1]=bounds.y0+rand()*(bounds.y1-bounds.y0);
  positions[i*3+2]=(rand()-.5)*bounds.z*2;
  seeds[i]=rand();
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.BufferAttribute(positions,3));
 geometry.setAttribute('aSeed',new THREE.BufferAttribute(seeds,1));
 const uniforms={uTime:{value:0},uSize:{value:size},
  uMin:{value:new THREE.Vector3(-bounds.x,bounds.y0,-bounds.z)},
  uSize3:{value:new THREE.Vector3(bounds.x*2,bounds.y1-bounds.y0,bounds.z*2)},
  uWind:{value:new THREE.Vector3(...wind)},
  uColor:{value:new THREE.Color(color)},uOpacity:{value:opacity}};
 const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,uniforms,
  vertexShader:MOTES_VERT,fragmentShader:MOTES_FRAG});
 const points=new THREE.Points(geometry,material);
 points.name='ambience-motes';points.frustumCulled=false;points.renderOrder=2;scene.add(points);
 geometry.setDrawRange(0,ambienceCount('balanced',count));
 return{points,max:count,
  update(time){uniforms.uTime.value=time;},
  setQuality(quality){geometry.setDrawRange(0,ambienceCount(quality,count));}};
}

// Waving cloth: a pennant on a pole, or a hanging banner. The wave is a
// vertex-shader bend growing toward the free edge; vertex colours paint
// the stripe, so cloth+stripe stay one mesh.
export function buildFlag(THREE,parent,{x=0,y=0,z=0,w=1.5,h=.85,color='#c65a28',
 stripe='#e8dcc0',ry=0,seed=0,hanging=false,pole=0,poleColor='#3a444a'}={}){
 const group=new THREE.Group();group.name=hanging?'ambience-banner':'ambience-flag';
 group.position.set(x,y,z);group.rotation.y=ry;parent.add(group);
 if(pole>0){
  const mast=new THREE.Mesh(new THREE.CylinderGeometry(.035,.045,pole,8),
   new THREE.MeshStandardMaterial({color:poleColor,roughness:.6,metalness:.4}));
  mast.position.y=-pole/2+.1;mast.castShadow=true;group.add(mast);
  const finial=new THREE.Mesh(new THREE.SphereGeometry(.07,10,8),mast.material);
  finial.position.y=.14;group.add(finial);
 }
 if(hanging){
  const rod=new THREE.Mesh(new THREE.BoxGeometry(w+.3,.07,.07),
   new THREE.MeshStandardMaterial({color:poleColor,roughness:.6,metalness:.4}));
  rod.position.y=.05;group.add(rod);
 }
 const segX=hanging?4:10,segY=hanging?10:4;
 const geometry=new THREE.PlaneGeometry(w,h,segX,segY);
 geometry.translate(hanging?0:w/2,hanging?-h/2:0,0);
 const main=new THREE.Color(color),band=new THREE.Color(stripe),colours=[];
 const pos=geometry.attributes.position;
 for(let i=0;i<pos.count;i++){
  const t=hanging?-pos.getY(i)/h:pos.getY(i)/h+.5;
  const c=hanging?(t>.8?band:main):(t>.42&&t<.62?band:main);
  colours.push(c.r,c.g,c.b);
 }
 geometry.setAttribute('color',new THREE.Float32BufferAttribute(colours,3));
 const uniforms={uTime:{value:0},uSeed:{value:seed*7.31},uSpan:{value:hanging?h:w}};
 const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92,side:THREE.DoubleSide});
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,uniforms);
  shader.vertexShader='uniform float uTime,uSeed,uSpan;\n'+shader.vertexShader.replace(
   '#include <begin_vertex>',`#include <begin_vertex>
   {float t=${hanging?'-position.y':'position.x'}/uSpan;
    float wave=sin(t*6.5-uTime*7.0+uSeed)*.085+sin(t*11.0-uTime*11.3+uSeed*1.7)*.03;
    transformed.z+=wave*t*t;
    transformed.${hanging?'x':'y'}+=sin(t*4.2-uTime*5.1+uSeed)*.028*t;}`);
 };
 material.customProgramCacheKey=()=>'ambience-cloth-'+(hanging?'banner':'flag');
 const cloth=new THREE.Mesh(geometry,material);
 cloth.castShadow=false;cloth.receiveShadow=true;group.add(cloth);
 return{group,cloth,update(time){uniforms.uTime.value=time;}};
}
