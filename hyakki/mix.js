'use strict';
// Decode each stem once. Holds and crossfades use the audio clock, including during tab suspension.
const Mix=(()=>{
 const E=window.AudioContext||window.webkitAudioContext;
 let ac,buses,master,duck,dry,verb,noise,current,voice,motor;
 const cache={},pending={},bg=['festival','omen','chase','rush','nine','dawn'];
 const levels=[.82,1,.85];let mute=false,request='',line=0,paused=false,channel=0;
 try{const m=JSON.parse(localStorage.getItem('rei.mix'));if(m){levels.splice(0,3,...m.levels);mute=m.mute}}catch{}
 function prefs(){try{localStorage.setItem('rei.mix',JSON.stringify({levels,mute}))}catch{}}
 function smooth(p,v,t=.02){p.cancelScheduledValues(ac.currentTime);p.setTargetAtTime(v,ac.currentTime,t)}
 function gain(out,v=1){const g=ac.createGain();g.gain.value=v;g.connect(out);return g}
 function init(){
  if(ac||!E)return;
  ac=new E();const comp=ac.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=4;comp.attack.value=.002;comp.release.value=.19;comp.knee.value=8;comp.connect(ac.destination);
  master=gain(comp,mute?0:.86);buses=levels.map(v=>gain(master,v));duck=gain(buses[0]);dry=gain(buses[2],.95);
  noise=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);const data=noise.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  verb=ac.createConvolver();const impulse=ac.createBuffer(2,ac.sampleRate*1.1,ac.sampleRate);
  for(let c=0;c<2;c++){const a=impulse.getChannelData(c);for(let i=0;i<a.length;i++)a[i]=(Math.random()*2-1)*(1-i/a.length)**4}
  verb.buffer=impulse;verb.connect(gain(dry,.26));
 }
 function prime(name,track=false){const key=(track?'music/':'voice/')+name;
  if(!ac)return Promise.resolve(null);
  return pending[key]??=fetch(key+'.mp3').then(r=>r.arrayBuffer()).then(b=>ac.decodeAudioData(b)).then(b=>cache[key]=b).catch(()=>{delete pending[key];return null});
 }
 function unlock(){init();if(ac&&ac.state!=='running'&&!paused)ac.resume().catch(()=>{})}
 function mixSong(name){
  if(!ac||request===name)return;request=name;
  const rev=++channel;
  if(current){smooth(current.vol.gain,0,.075);current.src.stop(ac.currentTime+.42);current=null}
  if(!name)return;
  prime(name,true).then(b=>{if(!b||rev!==channel)return;
   const vol=gain(duck,0),src=ac.createBufferSource();src.buffer=b;src.loop=true;src.connect(vol);smooth(vol.gain,.86,.061);src.start();current={vol,src}
  })
 }
 function hush(){
  line++;if(!ac)return;
  if(voice){smooth(voice.vol.gain,0,.01);voice.src.stop(ac.currentTime+.05);voice=null}
  smooth(duck.gain,1,.13)
 }
 function say(name){
  hush();if(!ac||!name)return;
  const id=line;
  prime(name).then(b=>{
   if(!b||id!==line)return;
   const src=ac.createBufferSource(),vol=gain(buses[1],1.14);
   src.buffer=b;src.connect(vol);voice={src,vol};smooth(duck.gain,.32,.021);
   src.onended=()=>{if(id===line){voice=null;smooth(duck.gain,1,.11)}};
   src.start(ac.currentTime+.018);
  })
 }
 function tone(hz=220,delay=0,duration=.2,wave='sine',v=.12,end=hz,pan=0,attack=.004,wet=false){
  if(!ac||mute)return;
  const t=ac.currentTime+delay,a=gain(dry,0),g=a.gain;
  if(wet)a.connect(verb);
  const src=wave==='noise'?ac.createBufferSource():ac.createOscillator();
  let node=src;if(wave==='noise'){src.buffer=noise;src.loop=true;node=ac.createBiquadFilter();node.type='bandpass';node.Q.value=1.2;src.connect(node)}
  else src.type=wave;
  node.frequency.setValueAtTime(hz,t);node.frequency.exponentialRampToValueAtTime(end,t+duration);
  if(pan&&ac.createStereoPanner){const stereo=ac.createStereoPanner();stereo.pan.value=pan;node.connect(stereo);node=stereo}
  node.connect(a);g.setValueAtTime(.0001,t);g.exponentialRampToValueAtTime(v,t+attack);g.exponentialRampToValueAtTime(.0001,t+duration);
  src.start(t);src.stop(t+duration+.01)
 }
 function roll(on){
  if(!ac)return;
  if(motor){smooth(motor.gain.gain,0,.04);motor.src.stop(ac.currentTime+.21);motor=null}
  if(!on)return;
  const src=ac.createBufferSource();src.buffer=noise;src.loop=true;
  const f=ac.createBiquadFilter();f.type='lowpass';f.frequency.value=430;
  const g=gain(dry,0);src.connect(f);f.connect(g);smooth(g.gain,.125,.08);
  const flutter=ac.createOscillator();flutter.frequency.value=28;flutter.connect(gain(g.gain,.047));flutter.start();
  src.onended=()=>flutter.stop();src.start();motor={src,gain:g}
 }
 function fx(id,n=0){
  if(!ac||mute)return;
  const ring=(p,d=0,v=.12)=>[1,2.008,2.76,4.09].forEach((x,i)=>tone(p*x,d,1.6-i*.28,'sine',v/(1+i),p*x*.997,i%2?.34:-.34,.004,true));
  const drum=(d=0)=>{tone(167,d,.72,'sine',.57,40);tone(260,d,.21,'triangle',.24,89);tone(1980,d,.32,'noise',.28,150,0,.002,true)};
  const swoosh=()=>{tone(4300,0,.56,'noise',.33,180,-.6,.048,true);tone(870,.036,.37,'sawtooth',.061,78,.62,.014)};
  switch(id){
   case 'lever':tone(368,0,.1,'triangle',.33,92);tone(4200,0,.08,'noise',.39,700);tone(115,.051,.16,'square',.085,53);tone(290,.06,.42,'triangle',.14,1300);tone(2200,.07,.24,'noise',.17,280);break;
   case 'seat':tone(3900,0,.075,'noise',.31,540,(n-1)*.68);tone(221,0,.14,'triangle',.37,68);tone([830,988,1245][n],.014,.16,'sine',.118,554,(n-1)*.54);break;
   case 'reach':
    drum();swoosh();
    for(let i=0;i<4;i++)tone([392,494,587,784][i]*n,.052*i,.49,'triangle',.18,[392,494,587,784][i]*n,0,.006,true);
    tone(70*n,.03,.36,'sawtooth',.067,545*n,0,.11);break;
   case 'chain':ring(n===1?880:1318,0,.075);tone(219*n,0,.2,'triangle',.12,996*n,n*.65-1);break;
   case 'coin':ring(1174);tone(2560,0,.1,'noise',.26,820);break;
   case 'chime':ring(880);ring(1320,.18,.08);break;
   case 'fail':tone(311,0,.54,'triangle',.21,139);tone(136,.13,.56,'sine',.29,55);break;
   case 'drum':drum();break;
   case 'slash':swoosh();break;
   case 'pulse':drum();drum(.24);tone(91,0,1,'sine',.17,46);break;
   case 'swell':tone(270,0,1.48,'noise',.4,5200,0,1.19,true);[0,1,2].forEach(i=>tone(85*2**i,0,1.35,'sawtooth',.037,1280*2**i,.5*i-.5,1.21));break;
   case 'glass':swoosh();for(let i=0;i<24;i++)tone(1000+Math.random()*3300,i*.019,.5,'sine',.07,330+i*101,Math.random()*2-1,.003,true);drum();break;
   case 'shock':drum();swoosh();tone(77,.07,1.1,'sawtooth',.11,33,0,.01,true);break;
   case 'pay':for(let i=0;i<Math.min(12,n);i++){tone(1510+120*(i%4),.045*i,.093,'sine',.092,1730,i%2?.5:-.5);tone(6320,.045*i,.051,'noise',.082,880)}break;
   case 'win':case 'mega':{
    drum();swoosh();const score=id==='win'?[659,880,988,1318,1760]:[523,659,784,1046,1174,1318,1568,2093,2637,3136];
    score.forEach((h,i)=>{const t=i*.062;tone(h,t,.48,'triangle',.162,h,i%2?.54:-.54,.006,true);tone(h/2,t,.38,'sine',.148,h/2)});
    if(id==='mega'){drum(.41);drum(.64);ring(1046,.65)}break
   }
  }
 }
 function warm(){try{init();prime('festival',true);['intro','promise','title','call','omen','left','right','mid','push','rush','nine','end','dawn','mask','unleash','chase','run','fight','battle','no','back','seven','keep','more','last','win','chance','bonus'].forEach(n=>prime(n));bg.slice(1).forEach(n=>prime(n,true))}catch{}}
 // Music and speeches named alike use different folders.
 function hold(){
  if(!ac)return;
  smooth(duck.gain,.025,.009);smooth(dry.gain,.06,.015);
  dry.gain.setTargetAtTime(.95,ac.currentTime+.14,.018);
  duck.gain.setTargetAtTime(1,ac.currentTime+.19,.08)
 }
 return {hold,warm,unlock,fx,tone,say,hush,roll,music:mixSong,levels,
  muted:()=>mute,toggle(){unlock();mute=!mute;if(ac)smooth(master.gain,mute?0:.86);prefs()},
  update(i,v){levels[i]=v;if(ac)smooth(buses[i].gain,v);prefs()},
  pause(v){paused=v;if(ac){if(v)ac.suspend().catch(()=>{});else ac.resume().catch(()=>{})}}
 }
})();

