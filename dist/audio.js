import {spatialMix} from './combat-feel.js?v=44.3';
import {MusicDirector} from './music.js?v=44.3';
import {feelFor} from './weapon-feel.js?v=44.3';
import {blastMix} from './frag.js?v=44.3';
// A layered impulse: broadband crack, low body, mechanical action and short reflections.
// Pure PCM generation keeps the weapon voice testable without an audio device.
const shotProfiles={
 lmg:{crack:.020,body:.095,pitch:73,thump:.52,action:.034,tail:.12,gain:1.03,crackScale:.9,bodyScale:1.15},
 rifle:{crack:.018,body:.072,pitch:91,thump:.42,action:.027,tail:.10,gain:1,crackScale:1,bodyScale:1},
 smg:{crack:.012,body:.038,pitch:139,thump:.26,action:.019,tail:.065,gain:.76,crackScale:1.15,bodyScale:.7},
 shotgun:{crack:.031,body:.13,pitch:63,thump:.66,action:.058,tail:.16,gain:1.1,crackScale:.85,bodyScale:1.35},
 marksman:{crack:.014,body:.095,pitch:76,thump:.55,action:.042,tail:.13,gain:1.04,crackScale:1.3,bodyScale:1.1},
 sidearm:{crack:.008,body:.026,pitch:165,thump:.18,action:.015,tail:.045,gain:.68,crackScale:.25,bodyScale:.55,actionScale:.35} // suppressed: soft crack, little body
};
export function acousticSpace(point,roofs){return roofs.some(r=>point.x>=r.x-r.w/2&&point.x<=r.x+r.w/2&&point.z>=r.z-r.d/2&&point.z<=r.z+r.d/2&&(point.y||0)<r.y-(r.thickness||.3)/2)?'room':'open';}
export function makeGunshot(sampleRate,seed=17,weapon='rifle',space='open'){
 const v=shotProfiles[weapon]||shotProfiles.rifle,data=new Float32Array(Math.ceil(sampleRate*.48));let low=0,mid=0,peak=0;
 for(let i=0;i<data.length;i++){
  const t=i/sampleRate;seed=(Math.imul(seed,1664525)+1013904223)>>>0;const white=seed/2147483648-1;
  low+=.075*(white-low);mid+=.36*(white-mid);
  const attack=Math.min(1,t/.0007),crack=(white-mid)*1.1*(v.crackScale??1)*Math.exp(-t/v.crack),body=low*2.9*(v.bodyScale??1)*Math.exp(-t/v.body),punch=Math.sin(2*Math.PI*v.pitch*t)*v.thump*Math.exp(-t/(v.body*.65));
  const action=t>v.action?(white-low)*.22*(v.actionScale??1)*Math.exp(-(t-v.action)/.012):0,tail=mid*.4*Math.exp(-t/v.tail);
  data[i]=attack*(crack+body+punch+action+tail);
 }
 const reflections=space==='room'?[[.018,.25],[.037,.19],[.071,.13],[.127,.07]]:[[.062,.10],[.115,.045]];
 for(let i=data.length-1;i>=0;i--){for(const [delay,gain]of reflections){const j=i-Math.round(sampleRate*delay);if(j>=0)data[i]+=data[j]*gain;}peak=Math.max(peak,Math.abs(data[i]));}
 for(let i=0;i<data.length;i++)data[i]*=.88/Math.max(peak,.01);return data;
}
export function makeExplosion(sampleRate,seed=71){
 const data=new Float32Array(Math.ceil(sampleRate*1.6));let low=0,mid=0,peak=0;
 for(let i=0;i<data.length;i++){const t=i/sampleRate;seed=(Math.imul(seed,1664525)+1013904223)>>>0;const white=seed/2147483648-1;low+=.035*(white-low);mid+=.22*(white-mid);
 const crack=(white-mid)*Math.exp(-t/.022)*1.3,body=low*4.2*Math.exp(-t/.24),thump=Math.sin(2*Math.PI*(65*t-12*t*t))*.7*Math.exp(-t/.19),tail=mid*.45*Math.exp(-t/.48),grit=t>.14?white*.16*Math.exp(-(t-.14)/.28)*(Math.sin(t*137)**8):0;
 data[i]=Math.min(1,t/.0005)*(crack+body+thump+tail+grit)*Math.min(1,(1.6-t)/.12);peak=Math.max(peak,Math.abs(data[i]));}
 for(let i=0;i<data.length;i++)data[i]*=.94/Math.max(peak,.001);return data;
}
// Original synthesized score: calm lobby pad, quiet match tension, a combat
// layer only while fighting is recent. Every sound is generated locally;
// there are no external streams, tracks or autoplay. Music ducks under
// enemy footsteps and its ceiling sits below them (see music.js).
export class CombatAudio {
 constructor(settings){this.settings=settings;this.ctx=null;this.active=false;this.next=0;this.step=0;this.duckUntil=0;this.ducked=false;this.mapId='district';this.nextAmbient=0;this.director=new MusicDirector();this.musicState='off';}
 setMap(mapId){this.mapId=mapId||'district';}
 start(){
  try{
   if(!this.ctx){
    const C=window.AudioContext||window.webkitAudioContext;this.ctx=new C();const c=this.ctx;
    this.master=c.createGain();this.master.gain.value=.68;const compressor=c.createDynamicsCompressor();compressor.threshold.value=-16;compressor.ratio.value=5;this.master.connect(compressor).connect(c.destination);
    this.music=c.createGain();this.effects=c.createGain();this.music.connect(this.master);this.effects.connect(this.master);
    if(c.createWaveShaper){const ws=c.createWaveShaper(),curve=new Float32Array(256);for(let i=0;i<256;i++){const x=i*2/255-1;curve[i]=Math.tanh(x*2.6);}ws.curve=curve;ws.connect(this.music);this.sat=ws;}else this.sat=this.music;
    if(c.createBiquadFilter&&c.createDelay){const lpf=c.createBiquadFilter(),del=c.createDelay(.5),fb=c.createGain();lpf.type='lowpass';lpf.frequency.value=2100;del.delayTime.value=.34;fb.gain.value=.28;lpf.connect(this.music);lpf.connect(del);del.connect(fb).connect(del);del.connect(this.music);this.musicHall=lpf;}else this.musicHall=this.music;
    this.buffer=c.createBuffer(1,c.sampleRate,c.sampleRate);const d=this.buffer.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
    this.shots={};for(const weapon of Object.keys(shotProfiles))for(const space of ['open','room'])this.shots[weapon+':'+space]=[17,69,127].map(seed=>{const pcm=makeGunshot(c.sampleRate,seed,weapon,space),buffer=c.createBuffer(1,pcm.length,c.sampleRate);buffer.copyToChannel(pcm,0);return buffer;});
    const blastPCM=makeExplosion(c.sampleRate);this.blastBuffer=c.createBuffer(1,blastPCM.length,c.sampleRate);this.blastBuffer.copyToChannel(blastPCM,0);
    this.next=c.currentTime+.06;
   }
   this.ctx.resume().catch(()=>{});this.levels();
  }catch{}
 }
 levels(){if(!this.ctx)return;const t=this.ctx.currentTime;this.master.gain.setTargetAtTime(this.settings.sound?.68:0,t,.03);this.music.gain.setTargetAtTime(this.director.gainAt(t,this.settings.music),t,.25);this.effects.gain.setTargetAtTime(this.settings.effects,t,.03);}
 markCombat(){if(this.ctx)this.director.markCombat(this.ctx.currentTime);}
 oscillator(freq,time,duration,type,volume,bus,end=freq){
  if(!this.ctx)return;const c=this.ctx,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(freq,time);o.frequency.exponentialRampToValueAtTime(Math.max(20,end),time+duration);g.gain.setValueAtTime(.001,time);g.gain.linearRampToValueAtTime(volume,time+.004);g.gain.exponentialRampToValueAtTime(.0001,time+duration);o.connect(g).connect(bus);o.onended=()=>{o.disconnect();g.disconnect();};o.start(time);o.stop(time+duration+.01);
 }
 noise(time,duration,volume,frequency,bus,type='highpass'){
  if(!this.ctx)return;const c=this.ctx,s=c.createBufferSource(),g=c.createGain(),f=c.createBiquadFilter();s.buffer=this.buffer;f.type=type;f.frequency.value=frequency;g.gain.setValueAtTime(volume,time);g.gain.exponentialRampToValueAtTime(.0001,time+duration);s.connect(f).connect(g).connect(bus);s.onended=()=>{s.disconnect();f.disconnect();g.disconnect();};s.start(time,Math.random()*.6,duration);s.stop(time+duration);
 }
 // A short, original percussion-led ident. Separate buses make skip/mute immediate,
 // including notes already scheduled by a cut. It never starts the combat loop.
 beginIntro(){
  this.stopIntro();if(!this.ctx||!this.settings.sound)return;
  this.introEffects=this.ctx.createGain();this.introEffects.connect(this.effects);
  this.introScore=this.ctx.createGain();this.introScore.gain.value=this.settings.music*.8;this.introScore.connect(this.master);
 }
 stopIntro(){
  const buses=[this.introEffects,this.introScore];this.introEffects=null;this.introScore=null;
  for(const bus of buses){if(!bus)continue;const t=this.ctx.currentTime;bus.gain.cancelScheduledValues(t);bus.gain.setTargetAtTime(0,t,.012);setTimeout(()=>bus.disconnect(),90);}
 }
 introCue(index){
  if(!this.ctx||!this.settings.sound||!this.introEffects)return;
  const c=this.ctx,t=c.currentTime,e=this.introEffects,m=this.introScore;
  let hall=m;
  if(c.createBiquadFilter&&c.createDelay){
   const lpf=c.createBiquadFilter(),del=c.createDelay(.6),fb=c.createGain(),boost=c.createGain();
   lpf.type='lowpass';lpf.frequency.setValueAtTime(520,t);lpf.frequency.exponentialRampToValueAtTime(1900,t+1.85);
   boost.gain.value=1.8;del.delayTime.value=.42;fb.gain.value=.42;
   lpf.connect(boost).connect(m);lpf.connect(del);del.connect(fb).connect(del);del.connect(boost);
   hall=lpf;setTimeout(()=>{lpf.disconnect();del.disconnect();fb.disconnect();boost.disconnect();},4200);
  }
  const pad=(f,dur=2.1)=>{this.oscillator(f,t,dur,'sine',.14,hall,f*1.002);this.oscillator(f*.997,t,dur,'triangle',.065,hall,f*.999);};
  const key=(at,f,dur=.55)=>this.oscillator(f,t+at,dur,'triangle',.11,hall,f);
  const chords=[
   [185.00,220.00,277.18,329.63],
   [146.83,185.00,220.00,277.18],
   [164.81,207.65,246.94,329.63],
   [138.89,164.81,207.65,246.94]
  ];
  for(const f of chords[index%4])pad(f);
  this.noise(t,1.9,.045,420,e,'bandpass');
  const melodies=[
   [[369.99,0],[440.10,.45],[554.37,.95],[493.88,1.45]],
   [[369.99,0],[440.10,.5],[587.33,1.0],[554.37,1.5]],
   [[329.63,0],[415.30,.45],[493.88,.95],[554.37,1.45]],
   [[277.18,0],[329.63,.5],[415.30,1.0],[369.99,1.5]]
  ];
  for(const [f,at] of melodies[index%4])key(at,f,.62);
 }
 update(scene){
  if(!this.ctx)return;const c=this.ctx;
  const name=scene===true?'match':scene===false?'lobby':scene;
  this.active=name==='match';
  const state=this.director.setScene(name,c.currentTime);
  const duck=c.currentTime<this.duckUntil||this.director.duckedAt(c.currentTime);
  if(state!==this.musicState||duck!==this.ducked){this.musicState=state;this.ducked=duck;
   const target=this.director.gainAt(c.currentTime,this.settings.music)*(c.currentTime<this.duckUntil&&!this.director.duckedAt(c.currentTime)?.3:1);
   this.music.gain.setTargetAtTime(target,c.currentTime,duck?.02:state==='combat'?.6:1.2);}
  if(c.state!=='running')return;if(this.next<c.currentTime-.2)this.next=c.currentTime+.04;
  if(state==='off'){this.next=c.currentTime+.06;return;}
  if(this.active&&this.settings.sound&&this.settings.effects>0&&c.currentTime>=this.nextAmbient){
   this.nextAmbient=c.currentTime+2.4;
   const env=this.mapId==='harbor'?[260,'lowpass',.028]:this.mapId==='quarry'?[620,'bandpass',.022]:this.mapId==='citadel'?[380,'bandpass',.024]:this.mapId==='substation'?[120,'bandpass',.026]:[180,'lowpass',.02];
   this.noise(c.currentTime,2.3,env[2],env[0],this.effects,env[1]);
  }
  while(this.next<c.currentTime+.13){this.beat(this.step++,this.next,state);this.next+=this.director.stepSeconds(state);}
 }
 beat(step,t,state='match'){
  if(this.settings.music<=0||!this.settings.sound||state==='off')return;
  const b=step%16,bar=Math.floor(step/16)%8,hall=this.musicHall||this.music;
  const chords=[
   [42,45,49,52],
   [42,45,49,52],
   [38,42,45,49],
   [38,42,45,49],
   [40,44,47,52],
   [40,44,47,52],
   [37,40,44,47],
   [37,40,44,47]
  ];
  const chord=chords[bar],freq=n=>440*2**((n-69)/12);
  if(state==='lobby'){
   // Calm: slow pad wash and a sparse gentle pluck, nothing percussive.
   if(b===0){for(const n of chord)this.oscillator(freq(n+12),t,3.4,'sine',.05,hall,freq(n+12)*1.002);}
   const pluck=[null,null,2,null,null,3,null,null,1,null,null,2,null,null,0,null];
   if(pluck[b]!==null)this.oscillator(freq(chord[pluck[b]]+24),t,.9,'triangle',.045,hall);
   return;
  }
  if(state==='match'){
   // Quiet tension: low drone root and a rare soft pulse. Footsteps own the mix.
   if(b===0){this.oscillator(freq(chord[0]),t,2.6,'sine',.09,hall,freq(chord[0])*.998);this.oscillator(freq(chord[2]+12),t,2.6,'sine',.028,hall);}
   if(b===8)this.oscillator(freq(chord[0]-12),t,.5,'sine',.05,hall,freq(chord[0]-12)*.99);
   return;
  }
  // Combat only: pad, arp, bass pulse and soft percussion swell in.
  if(b===0){for(const n of chord){const f=freq(n);this.oscillator(f,t,2.4,'sine',.075,hall,f*1.002);this.oscillator(f*.5,t,2.4,'triangle',.035,hall,f*.499);}}
  const arp=[0,null,2,null,3,null,1,null,2,null,3,null,1,null,0,null];
  if(arp[b]!==null)this.oscillator(freq(chord[arp[b]]+12),t,.45,'triangle',.055,hall);
  if(b%4===0)this.oscillator(freq(chord[0]-12),t,.22,'sine',.11,this.sat||hall,freq(chord[0]-12)*.94);
  if(b===4||b===12)this.noise(t,.09,.03,1800,hall,'bandpass');
  if(b===8)this.noise(t,.25,.022,1200,hall,'bandpass');
 }
 spatialBus(position={}){const c=this.ctx,g=c.createGain(),p=c.createStereoPanner(),f=c.createBiquadFilter(),mix=spatialMix(position);g.gain.value=mix.gain;p.pan.value=mix.pan;f.type='lowpass';f.frequency.value=position.frequency??mix.frequency;g.connect(f).connect(p).connect(this.effects);setTimeout(()=>{g.disconnect();f.disconnect();p.disconnect();},3000);return g;}
 gunshot(enemy=false,position={},weapon='rifle'){this.markCombat();const c=this.ctx,s=c.createBufferSource(),g=c.createGain(),voice=shotProfiles[weapon]||shotProfiles.rifle,clips=this.shots[(shotProfiles[weapon]?weapon:'rifle')+':'+(position?.space==='room'?'room':'open')];s.buffer=clips[Math.floor(Math.random()*clips.length)];s.playbackRate.value=1+(Math.random()-.5)*.035;g.gain.value=(enemy?.70:1)*voice.gain;const bus=enemy?this.spatialBus(position):this.effects;s.connect(g).connect(bus);s.onended=()=>{s.disconnect();g.disconnect();};s.start();this.duckUntil=c.currentTime+.35;
  // Mechanical signature after the shot: bolt, belt, slide, action click.
  const t=c.currentTime,mech={marksman:[.17,1500,.16],lmg:[.05,2600,.07],sidearm:[.06,3200,.08],smg:[.035,3800,.06],rifle:[.055,3000,.07]}[weapon];
  if(mech)this.noise(t+mech[0],.05,mech[2]*(enemy?.7:1),mech[1],bus,'bandpass');
  if(weapon==='marksman')this.noise(t+.30,.045,.13*(enemy?.7:1),2100,bus,'bandpass'); // bolt home
 }

 sound(name,position){
  if(!this.ctx||!this.settings.sound)return;const t=this.ctx.currentTime,b=this.effects;
  const tone=(f,d,v=.15,type='triangle',end=f)=>this.oscillator(f,t,d,type,v,b,end);
  if(name==='radio'){this.noise(t,.15,.09,1800,b,'bandpass');tone(1250,.055,.09,'sine');this.oscillator(930,t+.085,.06,'sine',.07,b);this.duckUntil=t+2;}
  if(name==='signal'){this.noise(t,.16,.14,1300,b,'lowpass');this.oscillator(110,t,.42,'sine',.28,b,40);for(let i=0;i<4;i++)this.oscillator([146.83,174.61,220,293.66][i],t+i*.14,.35,'triangle',.10,this.music);}
  if(name==='shot')this.gunshot(false,position,position?.weapon);
  if(name==='weapon'){this.noise(t,.08,.13,2800,b,'bandpass');tone(250,.045,.05,'triangle',180);}
  if(name==='shotgunPump'){this.noise(t,.075,.23,1750,b,'bandpass');this.noise(t+.11,.06,.19,2900,b,'highpass');}
  if(name==='fragPin'){this.noise(t,.04,.12,4200,b,'bandpass');this.oscillator(2900,t,.07,'sine',.07,b,1900);this.noise(t+.09,.05,.09,2600,b,'bandpass');}
  if(name==='fragThrow'){this.noise(t,.035,.16,3600,b,'bandpass');this.oscillator(2100,t,.05,'sine',.06,b,1300);this.noise(t+.05,.055,.15,3300,b,'bandpass');this.noise(t+.16,.10,.09,800,b,'lowpass');}
  if(name==='smokeBounce'){const bus=this.spatialBus(position),sf=position.surface,metal=sf==='metal',grass=sf==='grass',sand=sf==='sand',v=.85*(.35+.65*(position.strength??.6))*(position.roll?.55:1);
   // Hollow tin can: bright clank plus a low can-body resonance that
   // rings a little — clearly not the solid frag thud.
   this.noise(t,grass?.08:.045,(grass?.06:sand?.08:.15)*v,metal?3800:grass?850:sand?1900:2100,bus,'bandpass');
   if(!grass){this.oscillator(metal?1180:860,t,.16,'sine',.10*v,bus,metal?760:560);this.oscillator(metal?640:470,t,.22,'triangle',.07*v,bus,320);}}
  if(name==='fragBounce'){const bus=this.spatialBus(position),sf=position.surface,metal=sf==='metal',grass=sf==='grass',sand=sf==='sand',v=(.35+.65*(position.strength??.6))*(position.roll?.6:1);
   this.noise(t,grass?.09:.05,(grass?.07:sand?.09:.16)*v,metal?3400:grass?800:sand?1600:1300,bus,metal||sand?'bandpass':'lowpass');
   if(metal)this.oscillator(2350,t,.09,'sine',.09*v,bus,1400);else if(!grass)this.oscillator(sand?150:260,t,.06,'triangle',.08*v,bus,110);}
  if(name==='fragBeep'){const bus=this.spatialBus(position),urgent=(position.fuse??.5)<=.35;this.oscillator(urgent?2090:1560,t,.055,'sine',urgent?.17:.12,bus,urgent?2090:1560);}
  if(name==='smokePin'){this.noise(t,.04,.11,3900,b,'bandpass');this.oscillator(2400,t,.07,'sine',.06,b,1600);this.noise(t+.09,.05,.08,2300,b,'bandpass');}
  if(name==='smokeThrow'){this.noise(t,.035,.15,3300,b,'bandpass');this.oscillator(1750,t,.05,'sine',.05,b,1100);this.noise(t+.06,.06,.12,3000,b,'bandpass');this.noise(t+.18,.1,.07,750,b,'lowpass');}
  if(name==='knifeSwing'){const bus=position&&Number.isFinite(position.distance)?this.spatialBus(position):b;this.noise(t,.14,.16,2600,bus,'bandpass');this.noise(t+.05,.10,.10,1500,bus,'bandpass');}
  if(name==='knifeRaise'){const bus=this.spatialBus(position);this.noise(t,.10,.13,3200,bus,'bandpass');this.oscillator(1900,t,.08,'sine',.06,bus,1200);}
  if(name==='knifeHit'){const bus=position&&Number.isFinite(position.distance)?this.spatialBus(position):b;this.markCombat();this.noise(t,.09,.24,700,bus,'lowpass');this.oscillator(120,t,.12,'sine',.22,bus,55);}
  if(name==='armor'){tone(1800,.08,.12,'sine',1000);this.noise(t,.04,.07,4200,b);}
  if(name==='enemy')this.gunshot(true,position,position?.weapon);
  if(name==='enemyStep'){this.director.duckForStep(t);const bus=this.spatialBus(position),sf=position.surface,metal=sf==='metal',grass=sf==='grass',sand=sf==='sand',weight=(position.heavy?1.2:1)*Math.max(.04,Math.min(1,position.volume??.5));this.noise(t,grass?.13:sand?.11:.085,(grass?.10:sand?.12:.18)*weight,grass?900:sand?1700:metal?1650:650,bus,metal||sand?'bandpass':'lowpass');this.oscillator(metal?180:grass?60:85,t,.085,'sine',(grass?.05:.12)*weight,bus,metal?110:42);}
  if(name==='enemyReload'&&position.distance<24){const bus=this.spatialBus(position),dur=Math.min(position.duration||2.2,3.2),cues=feelFor(position.weapon).reloadCues;
   if(position.weapon==='shotgun'){for(let i=0;i<4;i++)this.noise(t+.35+i*.5,.07,.16,1900,bus,'bandpass');}
   else for(const [at] of cues)this.noise(t+at*dur,.07,.19,at<.2?2200:at<.65?1600:3200,bus,'bandpass');}
  if(name==='impact'&&position.distance<36){const bus=this.spatialBus(position),metal=position.material==='metal';this.noise(t,metal?.045:.075,metal?.15:.10,metal?4300:950,bus,metal?'highpass':'lowpass');if(metal)this.oscillator(2300,t,.07,'sine',.055,bus,1300);}
  if(name==='shellLoaded'){this.noise(t,.07,.17,1900,b,'bandpass');tone(190,.055,.045,'triangle',130);}
  if(name==='magInserted'){this.noise(t,.08,.21,1700,b,'bandpass');tone(180,.05,.07,'triangle',110);}
  if(name==='explosion'){this.markCombat();const mix=blastMix(position?.distance??0,!!position?.occluded),bus=this.spatialBus({...position,frequency:mix.frequency});
   const g=this.ctx.createGain();g.gain.value=mix.gain*1.15;
   const source=this.ctx.createBufferSource();source.buffer=this.blastBuffer;source.playbackRate.value=mix.crack>.4?1:.88;
   source.connect(g).connect(bus);source.start(t);source.onended=()=>{source.disconnect();g.disconnect();};
   // Sharp crack only near; low rumble carries far and through walls.
   if(mix.crack>0)this.noise(t,.07,.34*mix.crack,5200,bus,'highpass');
   this.oscillator(58,t,.7,'sine',.34*mix.rumble,bus,30);
   // Brief ear-ring when very close and unobstructed.
   if(mix.earRing)this.oscillator(4300,t+.05,1.1,'sine',.035,b,4250);
   this.duckUntil=Math.max(this.duckUntil,t+.65);}
  if(name==='molotovThrow'){this.noise(t,.06,.13,2600,b,'bandpass');this.noise(t+.1,.12,.08,700,b,'lowpass');}
  if(name==='molotovFire'){const bus=this.spatialBus(position);
   // Glass shatter first: bright ticks and falling glass tones, then
   // the fuel whoosh. Spatial, so walls/distance muffle it.
   this.noise(t,.04,.30,6200,bus,'highpass');this.noise(t+.02,.06,.24,4600,bus,'highpass');this.noise(t+.05,.05,.18,3800,bus,'highpass');
   for(let i=0;i<4;i++)this.oscillator(3400-i*520,t+i*.035,.09,'sine',.075,bus,1900-i*300);
   this.noise(t+.06,1.1,.20,900,bus,'bandpass');this.noise(t+.3,1.4,.10,500,bus,'lowpass');this.duckUntil=Math.max(this.duckUntil,t+.5);}
  if(name==='molotovCrackle'){const bus=this.spatialBus(position);
   // Burning crackle, kept under footsteps: small pops, low volume.
   for(let i=0;i<3;i++)this.noise(t+i*.13,.035,.045,1500+i*700,bus,'bandpass');
   this.noise(t,.4,.035,600,bus,'lowpass');}
  if(name==='molotovOut'){const bus=this.spatialBus(position);
   // Steam hiss as smoke smothers the pool.
   this.noise(t,1,.14,3400,bus,'highpass');this.noise(t+.15,.8,.09,1800,bus,'bandpass');}
  if(name==='smoke'){const bus=this.spatialBus(position);
   // Pop, then the hiss of the cloud billowing out over ~2s, settling
   // soft. Spatial bus keeps it under footsteps at distance.
   this.noise(t,.07,.24,2600,bus,'bandpass');
   this.noise(t+.05,2.1,.16,3400,bus,'highpass');
   this.noise(t+.15,1.8,.10,1500,bus,'lowpass');
   this.noise(t+1.6,1.4,.045,2600,bus,'highpass');
   this.duckUntil=Math.max(this.duckUntil,t+.4);}
  if(name==='bandage'||name==='healStart'){this.noise(t,.28,.11,4200,b,'bandpass');this.noise(t+.12,.22,.08,2600,b,'bandpass');this.noise(t+.3,.18,.05,1500,b,'lowpass');}
  if(name==='healLoop'){this.noise(t,.16,.045,2400,b,'bandpass');this.noise(t+.09,.12,.03,1300,b,'lowpass');}
  if(name==='healCancel'){this.noise(t,.09,.10,3000,b,'highpass');tone(340,.12,.05,'triangle',180);}
  if(name==='heal'){this.noise(t,.2,.05,1800,b,'lowpass');tone(520,.16,.09,'sine');this.oscillator(780,t+.12,.22,'sine',.09,b);}
  if(name==='hit'){tone(1450,.05,.16,'sine',980);}
  if(name==='head'){tone(2200,.065,.21,'sine',2850);this.oscillator(3300,t+.012,.055,'triangle',.11,b,2400);}
  if(name==='kill'){tone(720,.12,.17,'triangle',960);this.oscillator(1140,t+.075,.15,'triangle',.14,b);}
  if(name==='damage'){this.markCombat();this.noise(t,.16,.2,550,b,'lowpass');tone(70,.16,.2,'sine',36);}
  if(name==='reloadCue'){const cue=position?.cue,w=position?.weapon,heavy=w==='lmg'||w==='marksman';
   const click=(at,f,v,d=.06)=>this.noise(t+at,d,v,f,b,'bandpass');
   if(cue==='magOut'){click(0,heavy?1500:2300,.16);tone(heavy?170:260,.05,.05,'triangle',120);}
   if(cue==='magIn'){click(0,1700,.21,.08);tone(180,.05,.07,'triangle',110);}
   if(cue==='magSlap'){click(0,2100,.20,.06);click(.07,2600,.14,.05);}
   if(cue==='charge'){click(0,1900,.15);click(.11,3200,.20);}
   if(cue==='slide'){click(0,2800,.14);click(.09,3600,.18);}
   if(cue==='boltBack'){click(0,1400,.17,.08);tone(220,.07,.06,'triangle',150);}
   if(cue==='boltForward'){click(0,2000,.19,.07);click(.08,3000,.15,.05);}
   if(cue==='coverOpen'){click(0,900,.20,.10);tone(140,.09,.09,'triangle',90);}
   if(cue==='beltRattle'){for(let i=0;i<5;i++)click(i*.07,2400+i*220,.10,.04);}
   if(cue==='beltSeat'){click(0,1200,.22,.09);tone(130,.07,.10,'triangle',80);}
   if(cue==='coverClose'){click(0,800,.24,.09);tone(110,.08,.12,'triangle',65);}
   if(cue==='pump'){this.noise(t,.075,.23,1750,b,'bandpass');this.noise(t+.11,.06,.19,2900,b,'highpass');}}
  if(name==='reload'){const w=position?.weapon;this.noise(t,.09,.16,w==='lmg'?1200:w==='sidearm'?3000:2400,b,'bandpass');}
  if(name==='loaded'){const w=position?.weapon;
   if(w==='shotgun'){this.noise(t,.075,.23,1750,b,'bandpass');this.noise(t+.11,.06,.19,2900,b,'highpass');}
   else if(w==='marksman'){this.noise(t,.06,.18,2000,b,'bandpass');this.noise(t+.09,.05,.14,3000,b,'bandpass');}
   else if(w==='sidearm'){this.noise(t,.05,.15,3400,b,'bandpass');}
   else{this.noise(t,.08,.21,3400,b,'bandpass');tone(510,.055,.08,'square',295);}}
  if(name==='step'){const sf=position?.surface,sand=sf==='sand',metal=sf==='metal',grass=sf==='grass',v=Math.max(.02,Math.min(1,position?.volume??.7));this.noise(t,grass?.12:sand?.10:.065,(grass?.07:sand?.095:.082)*v,grass?850:sand?1800:metal?1500:620,b,metal||sand?'bandpass':'lowpass');tone(metal?165:grass?58:78,.065,(grass?.03:.062)*v,'sine',metal?95:42);}
  if(name==='dash'){this.noise(t,.3,.17,1400,b,'bandpass');tone(160,.2,.08,'sawtooth',45);}
  if(name==='ping'){tone(1560,.28,.16,'sine',1560);this.oscillator(1040,t+.09,.34,'sine',.10,b,1040);this.noise(t,.05,.05,3200,b,'bandpass');}
  if(name==='silent'){this.noise(t,.22,.05,900,b,'lowpass');tone(320,.18,.05,'sine',210);}
  if(name==='breaker'||name==='breakerReset'){const bus=position&&Number.isFinite(position.distance)?this.spatialBus(position):b,reset=name==='breakerReset';
   this.noise(t,reset?.08:.12,reset?.18:.30,reset?700:420,bus,'lowpass');
   this.oscillator(reset?120:96,t,reset?.2:.28,'sine',reset?.2:.3,bus,reset?70:38);
   if(reset)this.oscillator(660,t+.1,.12,'triangle',.08,bus);
   else{this.oscillator(1400,t+.02,.05,'square',.06,bus,700);this.noise(t+.09,.18,.16,240,bus,'lowpass');}}
  if(name==='floorSiren'){const bus=position&&Number.isFinite(position.distance)?this.spatialBus(position):b;
   for(let i=0;i<3;i++){this.oscillator(620,t+i*.9,.75,'sine',.16,bus,940);this.noise(t+i*.9,.5,.05,3200,bus,'bandpass');}}
  if(name==='floorLive'){const bus=position&&Number.isFinite(position.distance)?this.spatialBus(position):b;
   this.noise(t,.7,.22,2600,bus,'highpass');this.oscillator(90,t,.6,'sine',.25,bus,45);}
  if(name==='blackout'){this.noise(t,.35,.3,300,b,'lowpass');this.oscillator(70,t,.8,'sine',.3,b,32);}
  if(name==='pickup'){tone(660,.1,.12);this.oscillator(990,t+.08,.13,'triangle',.1,b);}
  if(name==='round'){for(let i=0;i<3;i++)this.oscillator([220,330,440][i],t+i*.13,.2,'triangle',.14,b);}
  if(name==='won'){for(let i=0;i<5;i++)this.oscillator([293.66,349.23,440,587.33,880][i],t+i*.12,.5,'triangle',.13,b);}
  if(name==='lost'){tone(160,.7,.2,'triangle',50);}
 }
}
