'use strict';
const $=selector=>document.querySelector(selector);
const all=selector=>Array.from(document.querySelectorAll(selector));
const cabinet=$('.cab'),windows=all('.reel'),buttons=all('.stop');
const motion=matchMedia('(prefers-reduced-motion: reduce)');
const names=['체리','벨','빨간 7','리플레이','수박','여우 가면'],positions=['왼쪽','가운데','오른쪽'];
const strips=[
 [2,0,1,3,4,1,5,2,3,1,4,2,0,3,5,0,1,4,3,2,1],
 [0,4,3,1,2,5,0,3,2,1,4,2,0,1,3,5,4,1,2,3,4],
 [1,3,2,0,4,5,1,3,0,2,4,3,1,5,2,4,3,0,1,4,2]
];
const cycle=21,rpm=80,speed=cycle*rpm/60000,ramp=158;
let live=false,preset=false,reels=[],result=null,sequence=[],raf=0;
const tone=Mix.tone,burstAt=Stage.sparks;
const randomWord=new Uint32Array(1);
function pick(count){
 const ceiling=4294967296-4294967296%count;
 do{crypto.getRandomValues(randomWord);}while(randomWord[0]>=ceiling);
 return randomWord[0]%count;
}

function mod(n,v){return((n%v)+v)%v;}
function symbolAt(i,step){return strips[i][mod(step,cycle)];}
// A drum moves by one cell per step. Project its circumferential distances
// onto the face of the cabinet. The short shutter samples only past motion.
const bandCanvases=windows.map(w=>{
 const canvas=document.createElement('canvas');canvas.setAttribute('aria-hidden','true');w.appendChild(canvas);
 return canvas;
});
const skins=['art/emblems.webp'].map(src=>{
 const img=new Image();
 img.addEventListener('load',()=>{if(reels.length)windows.forEach((_,i)=>paint(i))});
 img.src=src;return img;
});
const fitDrums=new ResizeObserver(entries=>{
 for(const {target,contentRect:box} of entries){
  const index=windows.indexOf(target),canvas=bandCanvases[index],scale=Math.min(3,devicePixelRatio||1);
  canvas.width=Math.max(2,Math.ceil(box.width*scale));canvas.height=Math.max(2,Math.ceil(box.height*scale));
  if(reels.length)paint(index)
 }
});
windows.forEach(w=>fitDrums.observe(w));
function paint(i){
 const r=reels[i],canvas=bandCanvases[i],ctx=canvas.getContext('2d');
 const W=canvas.width,H=canvas.height,rest=r.phase==='still';
 if(!rest&&calm)return;
 const pitch=.59,radius=H*.61;
 const center=H*.5;
 const d=rest?0:Math.min(.205,Math.abs(r.position-(r.lastPos??r.position))*.44);
 r.lastPos=r.position;
 const samples=d>.04?5:1;
 ctx.clearRect(0,0,W,H);
 ctx.imageSmoothingEnabled=true;
 ctx.imageSmoothingQuality='medium';
 ctx.globalCompositeOperation=samples>1?'lighter':'source-over';
 ctx.globalAlpha=1/samples;
 for(let j=0;j<samples;j++){
  const pos=r.position-d*j/samples,near=Math.round(pos);
  for(let n=-2;n<=2;n++){
   const k=near+n,id=symbolAt(i,k),u=pos-k;
   if(Math.abs(u)>2.03)continue;
   const red=id===2,im=skins[0];if(!im.naturalWidth)continue;
   const rect=[[14,82,483,395],[519,59,480,425],[1022,112,507,361],[5,577,493,364],[500,574,502,381],[1019,558,508,412]][id];
   const [sx,sy,sw,sh]=rect;
   const w=Math.min(W*(red?.946:.86),H*(red?.586:.478)),half=red?.441:.425;
   const x=(W-w)*.5;
   const step=samples===1?10:1;
   // Horizontal bands curve the artwork around the reel shoulder.
   for(let b=0;b<step;b++){
    const y1=center+radius*Math.sin((u-half+2*half*b/step)*pitch);
    const y2=center+radius*Math.sin((u-half+2*half*(b+1)/step)*pitch);
    if(y1>=H||y2<=0)continue;
    ctx.drawImage(im,sx,sy+sh*b/step,sw,sh/step,x,y1,w,y2-y1+(step>1?.48:0));
   }
  }
 }
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
}
// Cabinet controls, the three independent counters, and local lamp effects.
const segments=['abcdef','bc','abged','abgcd','fgbc','afgcd','afgecd','abc','abcdefg','abcdfg'];
const paths=['M2 0H14L12 2.5H4Z','M14.5 .5L15 1v10l-1.4 1.2-1.25-1.4V3Z','M13.6 13.2 15 14.5V25l-.5.5-2.15-2.4v-8.6Z','M2 26l2-2.5h8l2 2.5Z','M.5 25.5 0 25V14.5l1.4-1.3 1.25 1.3v8.6Z','M0 1l.5-.5L2.65 3v7.8L1.4 12.2 0 11Z','M2.1 12.7l1.6-1.2h7.6l1.6 1.2-1.6 1.35H3.7Z'];
function drawDigits(id,value,count){
 const el=$(id),val=String(value),number=val.padStart(count,' ');
 el.setAttribute('aria-label',val);
 const chars=[...number].map((v,i)=>'<g transform="translate('+(i*19)+' 2)">'+ paths.map((path,j)=>'<path fill="currentColor" opacity="'+(v!==' '&&segments[Number(v)]?.includes('abcdefg'[j])?1:.087)+'" d="'+path+'"/>').join('')+'</g>').join('');
 const width=number.length*19-4;
 el.innerHTML='<svg viewBox="-1 0 '+(width+2)+' 30" aria-hidden="true">'+chars+'</svg><span class="sr">'+val+'</span>'
}
let countFrame=0,lightsOut=0;
function clearLamps(){
 clearTimeout(lightsOut);cancelAnimationFrame(countFrame);
 cabinet.classList.remove('jack','paid','tension');
 windows.forEach(w=>w.classList.remove('pay','anticipate'));
 drawDigits('#payout',0,3);
}
function celebrate(r){
 cabinet.classList.remove('tension');
 windows.forEach(w=>w.classList.remove('anticipate'));
 const amount=r.award;
 if(!amount&&!r.upgrade)return;
 const wait=performance.now(),end=calm?0:Math.min(920,180+Math.sqrt(amount)*39);
 let shown=-1;
 function count(t){
  const u=end?Math.min(1,Math.max(0,(t-wait)/end)):1,n=Math.round(amount*(1-(1-u)**2));
  if(n!==shown){shown=n;drawDigits('#payout',n,3)}
  if(u<1)countFrame=requestAnimationFrame(count);
 }
 count(wait);
 if(r.kinds===1||r.upgrade)cabinet.classList.add('jack');
 cabinet.classList.add('paid');
 windows.forEach((w,i)=>w.classList.toggle('pay',r.symbols.some((s,k)=>i!==k&&s===r.symbols[i])));
 lightsOut=setTimeout(()=>{cabinet.classList.remove('jack','paid');windows.forEach(w=>w.classList.remove('pay'))},2300);
}
function detent(index,n){
 if(!calm)bandCanvases[index].animate([{translate:'0 0'},{translate:'0 3.4%',offset:.25},{translate:'0 -1.1%',offset:.6},{translate:'0 0'}],{duration:150,easing:'ease-out'});
 if(n===2&&result.symbols[sequence[0]]===result.symbols[sequence[1]]){
  cabinet.classList.add('tension');
  for(const k of sequence.slice(0,2))windows[k].classList.add('anticipate');
  burstAt(.42,.59,21);tone(1046.5,0,.13,'sine',.07);tone(1568,.09,.23,'sine',.06);
 }
}
const leverKey=$('#start');
let finger=null,dragged=false;
function throwLever(){
 if(calm)return;
 const cap=leverKey.querySelector('.cap');
 const from=getComputedStyle(cap).transform;
 leverKey.classList.remove('dragging');leverKey.style.removeProperty('--pull');
 cap.animate([{transform:from},{transform:'translateY(29%) rotate(-5deg) scaleY(.8)',offset:.31},{transform:'translateY(-3%)',offset:.77},{transform:'none'}],{duration:320,easing:'cubic-bezier(.18,.65,.4,1)'});
}
leverKey.addEventListener('pointerdown',e=>{
 if(leverKey.disabled||e.button!==0||!e.isPrimary)return;
 dragged=false;finger=e.clientY;leverKey.setPointerCapture(e.pointerId);leverKey.classList.add('dragging');
});
leverKey.addEventListener('pointermove',e=>{
 if(finger===null||!e.isPrimary)return;
 const delta=Math.min(.33,Math.max(0,(e.clientY-finger)/leverKey.clientHeight));
 leverKey.style.setProperty('--pull',delta*100+'%');
 if(delta>.24){finger=null;dragged=true;start()}
});
for(const event of ['pointerup','lostpointercapture','pointercancel'])leverKey.addEventListener(event,()=>{
 finger=null;leverKey.classList.remove('dragging');leverKey.style.removeProperty('--pull');
});
windows.forEach((w,i)=>w.addEventListener('pointerdown',e=>{if(e.button===0)pressStop(i)}));
const expandKey=$('#expand');
if(!document.fullscreenEnabled)expandKey.hidden=true;
expandKey.onclick=async()=>{
 try{
  if(document.fullscreenElement)await document.exitFullscreen();
  else await document.documentElement.requestFullscreen();
 }catch{expandKey.hidden=true}
};
document.addEventListener('fullscreenchange',()=>{
 expandKey.setAttribute('aria-pressed',String(!!document.fullscreenElement));
 expandKey.title=document.fullscreenElement?'전체 화면 종료':'전체 화면';expandKey.setAttribute('aria-label',expandKey.title);
});
const lightPoints=[[836,59,1.6],[266,382,1.2],[1400,382,1.2],[1199,59,.75],[442,42,.6],[1244,729,.72],[591,768,.6],[1378,854,.6],[276,866,.65],[761,19,.55],[302,163,.7],[1386,546,.85]];
lightPoints.forEach(([x,y,k],i)=>{
 const glow=document.createElement('i');
 glow.style.cssText='left:'+x/16.72+'%;top:'+y/9.41+'%;width:'+k*6+'%;animation-delay:'+(-i*1.37)+'s';
 $('.twinkles').appendChild(glow);
});

function flowing(r,now){
  const t=Math.max(0,now-r.start);
  return r.from+(t<ramp?speed*t*t/(2*ramp):speed*(t-ramp/2));
}
// The stop intent is synchronous. A physically continuous 80-RPM run then
// coasts into a 114ms brake. The ordered queue preserves rapid-tap order;
// Navigation may change the target of a reel before the brake engages.
let lastTouchdown=0,lockedTotal=0,plannedStop=0;
function queueBrake(i,now){
 const r=reels[i];if(r.phase!=='rolling')return;
 const seven=result.symbols.every(v=>v===2);
 const beat=seven&&!calm?[0,387,609][sequence.length]:146;
 const coastUntil=Math.max(now,r.start+ramp,plannedStop+beat-(2/speed+57));
 const f=flowing(r,coastUntil);
 let to=Math.ceil(f+2);
 while(symbolAt(i,to)!==result.symbols[i])to++;
 const duration=(to-f)/speed+57;
 plannedStop=coastUntil+duration;
 r.change={start:coastUntil,from:f,to,duration,slot:sequence.length};
 r.phase='braking';
}
function tick(now){
 if(!live)return;
 for(let i=0;i<3;i++){
  const r=reels[i],b=r.change;
  if(r.phase==='still')continue;
  if(r.phase==='rolling'||now<b.start)r.position=flowing(r,now);
  else{
   const left=Math.max(0,b.start+b.duration-now);
   r.position=left>=114?flowing(r,now):b.to-speed*left*left/228;
   if(left===0&&b.slot===lockedTotal&&(!lockedTotal||now-lastTouchdown>=106)){
    r.phase='still';r.position=mod(b.to,cycle);
    windows[i].classList.remove('spinning');
    windows[i].setAttribute('aria-label',positions[i]+' 릴: '+names[symbolAt(i,b.to)]);
    buttons[i].classList.add('stopped');
    lastTouchdown=now;lockedTotal++;
    if(lockedTotal===2&&(result.rare||result.symbols.every(v=>v===2)))Mix.hold();
    Mix.fx('seat',i);detent(i,lockedTotal);
    if(lockedTotal<3&&result.symbols.every(v=>v===2)){
     Stage.set({plate:lockedTotal===1?1:5,style:'fight',big:lockedTotal===1?'7':'7 7',dim:.27,dramatic:true});
     Stage.hit('shock');Mix.fx('reach',lockedTotal);
     message(lockedTotal===1?'壱  ◆  첫 번째 7':'弐  ◆  마지막 하나!')
    }else if(lockedTotal===2&&result.rare){Stage.hit('slash');Mix.fx('slash')}
    else if(lockedTotal<3&&result.order&&!result.fault){
     Stage.sparks(.24+.26*i,.68,40);Mix.fx('chain',lockedTotal)
    }
   }
  }
  paint(i);
 }
 if(lockedTotal===3){finish();return}
 raf=requestAnimationFrame(tick);
}

let calm=motion.matches,home=true,paused=false,demo=false,main=null,cutscene=false,pushing=false;
const dataKey='hyakki.bell.1',pays=[2,8,30,3,5,12];
const zones={
 fest:['여름 축제','축제','normal','festival',0,'festival'],
 omen:['귀신의 전조','전조','cz','omen',1,'omen'],
 gate:['천 개의 문','천본문','cz','chase',2,'gate'],
 rush:['백귀 러시','러시','at','rush',3,'rush'],
 face:['가면 결전','결전','cz','chase',4,'fight'],
 nine:['구미 각성','각성','gold','nine',6,'gold'],
 ash:['잔불','잔불','normal','festival',11,'festival']
};
function fresh(){return {wallet:5000,balls:0,games:0,z:'fest',g:0,fire:0,miss:0,charm:0,set:0,correct:0,life:0,crack:0,seven:false,paid:0,story:'intro',extra:0,spins:0}}
let s=fresh(),savedRoll=null;
function seat(pos=[0,4,2]){
 reels=pos.map(position=>({position,phase:'still'}));
 windows.forEach((w,i)=>{w.classList.remove('spinning');w.setAttribute('aria-label',positions[i]+' 릴 · '+names[symbolAt(i,pos[i])]);paint(i)})
}
function snapshot(){
 return {s,home,preset,pos:reels.map(r=>mod(Math.round(r.position),cycle)),spin:live?{result,sequence}:savedRoll}
}
function save(){if(!demo)try{sessionStorage.setItem(dataKey,JSON.stringify(snapshot()))}catch{}}
function restore(d){
 s=d.s;preset=d.preset;savedRoll=d.spin;seat(d.pos)
}
function load(){
 seat();
 try{
  const d=JSON.parse(sessionStorage.getItem(dataKey));
  if(d?.s&&Object.hasOwn(zones,d.s.z)&&d.pos?.length===3&&d.pos.every(Number.isInteger)){restore(d);return}
  const old=JSON.parse(sessionStorage.getItem('midnight.parade.round'));
  if(old?.v===1&&['wallet','balls','games'].every(k=>Number.isSafeInteger(old[k])&&old[k]>=0)){
   for(const k of ['wallet','balls','games'])s[k]=old[k]
  }
 }catch{}
}
function message(t){
 const el=$('#msg');el.textContent=t;el.style.transform='none';
 el.style.transform='scaleX('+Math.min(1,el.parentNode.clientWidth*.93/Math.max(1,el.scrollWidth))+')'
}
function meter(){
 $('#wallet').textContent=s.wallet.toLocaleString('ko-KR');
 drawDigits('#balls',s.balls,4);drawDigits('#g-count',String(s.games).padStart(4,'0'),4);
 const [,name,style]=zones[s.z];
 for(const k of ['normal','cz','at','gold'])cabinet.classList.toggle(k,k===style);
 cabinet.classList.toggle('rolling',live);cabinet.classList.toggle('prepared',preset);
 const progress={fest:'혼불 '+s.fire+'/3',omen:'전조 '+s.g+'G',gate:'부적 '+s.charm+'/3',rush:'SET '+s.set,face:'균열 '+s.crack+'/3',nine:'상위 AT',ash:'잔여 '+s.g+'G'};
 $('#mode').textContent=name;$('#progress').textContent=progress[s.z];
 const [n,total]=({fest:[s.fire,3],omen:[3-s.g,2],gate:[s.charm,3],face:[s.crack,3],ash:[s.g,3],nine:[s.g,9]})[s.z]||[s.g,7];
 $('#lights').innerHTML=Array.from({length:total},(_,i)=>'<i class="'+(i<n?'on':'')+'"></i>').join('');
 const lock=live||cutscene||!!savedRoll;
 $('#insert').disabled=lock||s.wallet<500;$('#bet').disabled=lock||preset;$('#bet').setAttribute('aria-pressed',String(preset));
 $('#reset').disabled=live;$('#demo').disabled=live;leverKey.disabled=live;
 $('#demo').classList.toggle('active',demo);$('#demo').textContent=demo?'체험 중 · 모드 변경':'모드 체험';
 $('#resume').hidden=!demo;
 $('#title').hidden=$('#tour').hidden=!home;$('#hud').hidden=home||cutscene;
 $('#begin').textContent=savedRoll||s.story!=='intro'?'▶　이어하기':'▶　게임 시작';
 if(!live)buttons.forEach(b=>{b.disabled=true;b.classList.remove('next')});
}
function hud(){
 const {z,g,charm,fire,crack,life,set,correct}=s;
 const subtitle={fest:'祭',omen:g===2?'青':'赤',gate:'CZ',rush:'AT  ·  SET '+set,face:'第'+set+'戦',nine:'上位 AT',ash:'残火'};
 $('#zone').innerHTML=zones[z][0]+' <small>'+subtitle[z]+'</small>';
 $('#stock').innerHTML=z==='fest'?'혼불 <b>'+fire+'</b> / 3':'잔여 <b>'+g+'</b> G';
 $('#objective').textContent=({
  fest:['혼불 세 개로 귀신의 길을 밝혀라','첫 번째 혼불이 방울에 깃들었다','혼불 하나면 귀신의 길이 열린다'][fire],
  omen:charm?'부적 1장 확보  ·  붉은 문을 향해':'희귀역으로 부적을 먼저 얻어라',
  gate:'부적 '+charm+' / 3　◆　'+(3-charm)+'장 더 모으면 러시',
  rush:'순서 성공 '+correct+'회　◆　결전 균열 '+Math.min(3,Math.floor(correct/2))+'　◆　부활 '+life,
  face:'가면 균열 '+crack+' / 3　◆　부활 '+life+'회',
  nine:s.seven?'첫 회전 빨간 7 확정':'새벽까지 달려라　◆　누적 획득 '+s.paid+'장',
  ash:'희귀역 당첨으로 백귀 러시 복귀'
 })[z]
}
function stage(wind=false){
 const {z,g}=s,info=zones[z];let plate=info[4];
 if(z==='fest')plate=[0,8,11][s.fire];
 if(z==='omen'&&g===1)plate=10;
 if(z==='face'&&(wind||g===1))plate=10;
 if(z==='rush'&&wind&&s.set===2)plate=5;
 Stage.set({plate,style:info[5],dramatic:wind,cracks:z==='face'?s.crack:0,orbs:z==='fest'?s.fire:z==='gate'?s.charm:0,turn:s.spins});
 hud()
}
function ready(line){
 cutscene=false;pushing=false;$('#script').hidden=$('#skip').hidden=$('#push').hidden=true;
 $('#order').innerHTML='';Stage.prompt(false);cabinet.classList.remove('freeze','fx');
 meter();if(home){Stage.set({plate:0,title:true,style:'festival'});message(savedRoll?'회전 이어하기':'게임 시작  ◆  레버');return}
 Mix.music(zones[s.z][3]);stage();message(line|| (preset?'준비 완료  ◆  레버':s.balls<3&&s.wallet<500?'메달 소진  ◆  새 게임':'레버를 당기세요'))
}
// Every cut carries its own lighting, music cue, voice and subtitle.
// The only indefinite cuts are inputs. Advance the scene clock only while visible.
const captions={
 intro:'린|언니가 귀신이 됐어!',promise:'린|반드시 데려올 거야!',call:'레이|린! 들리니?',mask:'레이|오지 마! 난 이제 돌아갈 수 없어.',
 run:'린|이 앞이야!',fight:'린|비켜!',unleash:'린|타올라라, 내 목숨이여!',no:'린|아직이야!',end:'린|어서 와, 언니.',dawn:'레이|다녀왔어, 린.',
 omen:'귀신의 행렬이 다가온다',chase:'천 개의 문  ·  부적 세 장을 모아라',rush:'백귀 러시　7G',keep:'러시 계속　◆　두 번째 세트',nine:'구미 각성　◆　상위 AT 9G',battle:'최후의 결전　◆　가면을 깨라',back:'부활',seven:'빨간 7을 노려라!',title:'백귀야행  〜 새벽의 방울 〜',push:'눌러라!',chance:'린|지금이야!',win:'대당첨!',bonus:'보너스!'
};
const shot=(ms,plate,voice,opts={})=>({ms,plate,voice,...opts});
const blackout=()=>shot(890,-1,'',{track:'',fx:'pulse'});
const press=(plate,text,cracks=0)=>shot(0,plate,'push',{text,fx:'drum',style:'fight',dim:.31,cracks});
const rushStamp=()=>shot(1870,3,'rush',{style:'rush',stamp:1,dim:.36,track:'rush',hit:'mega'});
const rise=()=>[shot(2410,5,'unleash',{fx:'swell',style:'fight'}),press(10,'마지막 봉인을 깨라',3),shot(780,6,'',{hit:'glass',style:'gold',track:'nine'}),shot(2100,6,'nine',{hit:'mega',stamp:2,dim:.35,style:'gold'}),shot(1740,6,'seven',{style:'gold',fx:'chime'})];
function cues(id){
 switch(id){
 case 'intro':return [
  shot(1900,8,'',{track:'festival',fx:'chime',text:'여름 축제의 마지막 불꽃이 꺼지던 밤',fade:true,style:'festival'}),
  shot(2890,9,'intro',{track:'omen',hit:'shock',style:'omen'}),
  shot(2990,1,'call',{style:'omen',fade:true}),shot(2380,11,'promise',{track:'festival',fx:'chime',fade:true,style:'festival'}),
  shot(1750,0,'title',{stamp:0,dim:.38,hit:'win',style:'festival'})];
 case 'omen':return [shot(690,11,'',{track:'',fx:'pulse',dim:.48}),shot(1800,1,'omen',{hit:'shock',track:'omen',style:'omen',big:'前兆',blue:true,dim:.25})];
 case 'gate':return [shot(1660,2,'run',{track:'chase',hit:'slash',style:'gate'}),shot(1850,2,'chase',{style:'gate',hit:'shock',dim:.4,big:'千本鳥居'})];
 case 'open':return [shot(1090,2,'fight',{hit:'slash',track:'chase',style:'gate'}),blackout(),press(5,'세 장의 부적을 불태워라'),shot(770,3,'',{track:'rush',hit:'glass',style:'rush'}),rushStamp()];
 case 'face':return [shot(2680,1,'mask',{track:'',fx:'pulse',style:'fight',fade:true}),shot(1620,4,'battle',{track:'chase',style:'fight',hit:'shock',big:'最終決戦',dim:.38})];
 case 'keep':return [shot(910,10,'chance',{cracks:3,fx:'swell'}),press(10,'가면을 부숴라',3),shot(640,4,'',{track:'rush',hit:'glass'}),shot(1590,3,'keep',{big:'継続',hit:'win',style:'rush',blue:true})];
 case 'nine':return [blackout(),...rise()];
 case 'revive':case 'revive9':return [
  shot(1320,9,'',{track:'',fx:'fail',text:'불꽃이 꺼진다…',fade:true}),blackout(),shot(1250,5,'no',{hit:'slash',style:'fight'}),
  shot(1240,3,'back',{big:'復活',dim:.28,hit:'mega',style:'rush',track:'rush'}),...(id==='revive9'?rise():[rushStamp()])];
 case 'shut':return [shot(780,2,'',{fx:'drum',dim:.26,style:'gate'}),shot(1630,1,'',{style:'omen',fx:'fail',track:'',text:'마지막 문이 닫혔다. 다시 혼불을 모아야 해.',fade:true})];
 case 'lost':return [shot(1790,9,'',{track:'',fx:'fail',fade:true,text:'행렬이 안개 속으로 사라졌다.'}),shot(1730,11,'',{fx:'chime',style:'festival',text:'방울이 식기 전, 마지막 세 번의 기회',fade:true})];
 case 'return':return [shot(1250,5,'no',{hit:'slash',style:'fight'}),shot(1220,3,'back',{big:'復活',dim:.28,hit:'win',style:'rush',track:'rush'}),rushStamp()];
 case 'dawn':return [shot(1070,10,'',{cracks:3,track:'',fx:'pulse'}),shot(1260,11,'',{hit:'glass',track:'dawn',style:'day'}),shot(2540,7,'end',{style:'day',fade:true}),shot(2250,7,'dawn',{style:'day',fx:'chime'}),shot(3990,7,'',{style:'day',dim:.24,big:'夜明け',text:s.paid?'새벽의 방울　◆　러시 누적 '+s.paid+'메달':'두 사람의 방울이 다시 함께 울렸다.'})];
 case 'plus':return [shot(1310,s.z==='nine'?6:3,'more',{hit:'win',big:'+'+s.extra+' G',style:s.z==='nine'?'gold':'rush',text:s.extra===2&&s.z==='rush'?'회전 추가  ◆  부활권 +1':'회전 추가!'} )];
 case 'jack':return [shot(1600,zones[s.z][4],'win',{hit:'mega',big:'777',style:zones[s.z][5],dim:.3,text:'대당첨  ◆  30메달'})];
 case 'jackPlus':return [...cues('jack'),...cues('plus')];
 default:return []
 }
}

let list=[],frame=0,remain=0,previous=0;
function nextCut(skip=false){
 cancelAnimationFrame(frame);
 if(skip&&!pushing)while(list.length&&list[0].ms)list.shift();
 Stage.prompt(false);
 if(!list.length){
  if(skip)Mix.hush();
  s.story='';s.show7=false;ready();save();return
 }
 const q=list.shift();
 pushing=!q.ms;$('#push').hidden=!pushing;$('#skip').hidden=pushing;
 cabinet.classList.toggle('freeze',q.plate<0);
 if(q.track!=null)Mix.music(q.track);
 if(q.hit){Stage.hit(q.hit);Mix.fx(q.hit)}
 if(q.fx)Mix.fx(q.fx);
 if(q.voice)Mix.say(q.voice);else Mix.hush();
 const cap=q.text||captions[q.voice]||'';
 $('#script').hidden=!cap;$('#script').innerHTML=cap.includes('|')?'<em>'+cap.replace('|','</em>') :cap;
 Stage.set({dramatic:!q.fade,...q});Stage.prompt(pushing);
 message(pushing?'PUSH  ◆  스페이스':({intro:'서막  ◆  사라진 언니',dawn:'종막  ◆  새벽의 방울',plus:'회전 수 추가',jack:'빨간 7  ◆  30장'})[s.story]||'◆  '+zones[s.z][0]+'  ◆');
 if(!pushing){
  remain=q.ms;previous=performance.now();
  const run=now=>{
   if(!paused)remain-=Math.min(90,Math.max(0,now-previous));
   previous=now;
   if(remain<=0)nextCut();else frame=requestAnimationFrame(run)
  };frame=requestAnimationFrame(run)
 }
}
function play(){
 home=false;
 if(savedRoll){const {result:r,sequence:seq}=savedRoll;savedRoll=null;ready();roll(r,seq);return}
 if(!s.story){ready();return}
 cutscene=true;list=s.show7?[...cues('jack'),...cues(s.story)]:cues(s.story);meter();cabinet.classList.add('fx');nextCut()
}
function advance(){
 if(!cutscene||paused)return;
 if(pushing){Mix.fx('lever');Stage.sparks();pushing=false;nextCut()}
 else nextCut(true)
}
function resetView(){
 cancelAnimationFrame(frame);cancelAnimationFrame(raf);
 Mix.hush();Mix.roll(false);Mix.music('');Stage.clear();clearLamps();
 cutscene=pushing=live=false;list=[];result=null;sequence=[];savedRoll=null;
 $('#script').hidden=$('#skip').hidden=$('#push').hidden=true;
 cabinet.classList.remove('fx','freeze');buttons.forEach(b=>b.classList.remove('stopped'))
}
const choose=a=>a[pick(a.length)];
function lottery(){
 const {z,g}=s,x=pick(1000);
 let id=-1,order=null;
 if(z==='nine'&&s.seven)id=2;
 else if(z==='rush'||z==='nine'){
  const upper=z==='nine';
  if(x<(upper?795:671)||!s.spins&&z==='rush'){
   id=1;order=choose([[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]])
  }else if(x<(upper?908:785))id=choose([0,4,0,4,5,2]);
  else if(x<(upper?964:865))id=3
 }else{
  const rare={gate:165,face:164,omen:211,fest:124,ash:127}[z];
  const win={gate:545,face:469,omen:513,fest:461,ash:401}[z];
  if(x<rare)id=choose([0,0,0,4,4,4,5,5,2]);
  else if(x<win||(z==='fest'&&s.games===0))id=choose([1,1,3])
 }
 const symbols=id===-1?[pick(6),pick(6),pick(6)]:[id,id,id];
 if(id===-1&&symbols[0]===symbols[1]&&symbols[1]===symbols[2])symbols[2]=(symbols[0]+1+pick(5))%6;
 return {symbols,order,rare:[0,2,4,5].includes(id),fault:false,
  tell:id===2||id===5||pick(100)<(id<0?4:id===3||id===1?10:60),revive:pick(100)<19}
}
function zone(z,g,story){
 s.z=z;s.g=g;s.story=story;s.spins=0;
 if(z==='fest'){s.fire=s.miss=0}
 if(z==='omen'){s.charm=0}
 if(z==='rush'){
  if(s.set===0){s.life=s.paid=0}
  s.set++;s.correct=s.crack=0
 }
 if(z==='face')s.crack=Math.min(3,Math.floor(s.correct/2));
 if(z==='nine')s.seven=true;
 if(z==='ash'){s.set=s.life=0}
}
function resolve(r){
 const [a,b,c]=r.symbols,match=a===b&&b===c;
 r.kinds=match?1:3;r.award=match?pays[a]:0;
 const gain=match?(r.rare?2:1):0;
 const before=s.z;let caption='';
 s.balls+=r.award;s.games++;s.spins++;s.story='';
 if(before!=='fest')s.g--;
 if(['rush','face','nine'].includes(before))s.paid+=r.award;
 switch(before){
 case 'fest':{
  s.miss=match?0:s.miss+1;
  if(s.miss===3){s.miss=0;s.fire++;caption='혼불 +1'}else{s.fire+=gain;if(gain)caption='혼불 +'+gain}
  if(s.fire>=3)zone('omen',2,'omen');
  break
 }
 case 'omen':
  if(r.rare){s.charm=1;caption='부적 확보'}
  if(!s.g)zone('gate',5,'gate');
  break;
 case 'gate':
  s.charm+=gain;if(gain)caption='부적 +'+gain;
  if(s.charm>=3)zone('rush',7,'open');
  else if(!s.g){zone('fest',0,'shut');caption='문이 닫혔습니다'}
  break;
 case 'rush':case 'nine':{
  if(r.order&&!r.fault){s.correct++;caption='순서 성공'}
  if(s.seven){s.seven=false;s.story='jack'}
  else if(r.rare){
   s.extra=a===2||a===5?2:1;s.g+=s.extra;if(before==='rush'&&s.extra===2)s.life++;
   s.story=a===2?'jackPlus':'plus'
  }
  if(!s.g)before==='nine'?zone('ash',3,'dawn'):zone('face',2,'face');
  break
 }
 case 'face':{
  s.crack=Math.min(s.crack+gain,3);if(gain)caption='균열 +'+gain;
  if(!s.g){
   let revive=s.crack<3;
   if(revive&&!s.life&&!r.revive){zone('ash',3,'lost');break}
   if(revive&&s.life)s.life--;
   if(s.set===1)zone('rush',7,revive?'revive':'keep');
   else zone('nine',9,revive?'revive9':'nine')
  }
  break
 }
 case 'ash':
  if(r.rare)zone('rush',7,'return');
  else if(!s.g)zone('fest',0,'');
 }
 if(a===2&&match&&!s.story)s.story='jack';
 s.show7=a===2&&match&&!['jack','jackPlus'].includes(s.story);
 r.upgrade=!!s.story&&!['lost','shut'].includes(s.story);
 return r.fault?'순서 실패  ◆  다음 회전':match?names[a]+' +'+r.award+(caption?'  ·  '+caption:''):caption||'다시 레버를 당기세요'
}
function nav(){
 const order=result?.order,k=sequence.length,i=order?.[k];
 buttons.forEach((b,j)=>b.classList.toggle('next',i===j&&!result.fault));
 if(!order)return;
 if(result.fault){$('#order').innerHTML='';$('#objective').textContent='순서 실패  ·  남은 릴을 정지하세요';message('순서 실패');return}
 $('#order').innerHTML=order.map((n,j)=>'<i class="'+(j<k?'done':j===k?'current':'')+'">'+(n+1)+'</i>').join('');
 if(k<3){
  $('#objective').textContent=positions[i]+' 정지  ◆  '+order.map(j=>j+1).join(' → ');
  message('순서  ◆  '+order.map(j=>j+1).join(' → '));
  Mix.say(['left','mid','right'][i])
 }else{$('#objective').textContent='순서 성공!';message('성공!')}
}
function pressStop(i){
 if(!live||paused||sequence.includes(i))return;
 if(result.order&&result.order[sequence.length]!==i&&!result.fault){
  result.fault=true;result.symbols[i]=3;Mix.hush();Mix.fx('fail')
 }
 queueBrake(i,performance.now());sequence.push(i);buttons[i].disabled=true;nav();save()
}
function roll(r,seq=[]){
 clearLamps();Mix.hush();Mix.fx('lever');Mix.roll(true);
 live=true;sequence=[];plannedStop=lockedTotal=lastTouchdown=0;result=r;
 const now=performance.now();
 reels.forEach((drum,i)=>{
  Object.assign(drum,{start:now,from:drum.position,phase:'rolling',change:null});
  windows[i].classList.add('spinning');buttons[i].disabled=false;buttons[i].classList.remove('stopped')
 });
 meter();stage(true);message('빨간 버튼을 눌러 정지');
 if(!r.order){
  if(s.seven)Mix.fx('swell');
  else if(r.tell){Mix.say('chance');Mix.fx('pulse');Stage.hit('slash');$('#objective').textContent='찬스!  ◆  세 릴을 정지하라'}
  else if(s.g===1)Mix.say('last');
  else if(s.z==='omen'||s.z==='face'){Mix.fx('drum');Stage.sparks(.5,.47,26)}
 }
 nav();for(const i of seq)pressStop(i);
 save();raf=requestAnimationFrame(tick)
}
function finish(){
 live=false;Mix.roll(false);$('#order').innerHTML='';
 const r=result,line=resolve(r);celebrate(r);
 if(r.award){Mix.fx('pay',r.award);if(!s.story){Stage.sparks(.5,.58,r.rare?96:36);Mix.fx(r.rare?'win':'chime');if(r.rare)Mix.say('bonus')}}
 else if(!s.story&&!r.fault)Mix.fx('fail');
 sequence=[];result=null;save();
 if(s.story)play();
 else{ready(line);if(s.z==='face'&&r.award){Stage.hit('shock');Mix.fx('shock')}}
}
function insert(){
 if(s.wallet<500)return false;
 s.wallet-=500;s.balls+=50;Mix.fx('coin');return true
}
function prepare(){
 if(s.balls<3&&!insert()){openPanel(demo?'#gallery':'#confirm');return false}
 return true
}
function start(){
 if(live||paused)return;
 Mix.unlock();throwLever();
 if(home){play();return}
 if(cutscene){advance();return}
 if(!prepare())return;
 s.balls-=3;preset=false;roll(lottery())
}

let frozenAt=0;
function syncPause(){
 const p=document.hidden||!!$('dialog[open]');
 if(p===paused)return;
 paused=p;Stage.pause(p);Mix.pause(p);
 if(live){
  if(p){frozenAt=performance.now();cancelAnimationFrame(raf)}
  else{
   const delta=performance.now()-frozenAt;
   for(const r of reels){r.start+=delta;if(r.change)r.change.start+=delta}
   if(plannedStop)plannedStop+=delta;if(lastTouchdown)lastTouchdown+=delta;
   raf=requestAnimationFrame(tick)
  }
 }
}
function openPanel(id){
 Mix.unlock();
 $('#resume').hidden=!demo;
 $(id).showModal();$(id).scrollTop=0;syncPause()
}
function closePanel(el){el.close();syncPause()}
all('dialog').forEach(d=>{d.addEventListener('close',syncPause);d.addEventListener('click',e=>{if(e.target===d&&e.target!==document.activeElement){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)closePanel(d)}})});
all('.close').forEach(b=>b.onclick=()=>closePanel(b.closest('dialog')));
document.addEventListener('visibilitychange',syncPause);
const library=[
 [8,'서막','사라진 언니','fest',0,'intro'],
 [1,'전조 · 2G','귀신의 행렬','omen',2,'omen'],
 [2,'찬스 존 · 5G','천 개의 문','gate',5,'gate'],
 [3,'AT · 7G','백귀 러시','rush',7,'open'],
 [4,'최종전 · 2G','가면 결전','face',2,'face'],
 [5,'역전 · 7G','부활','rush',7,'revive'],
 [6,'상위 AT · 9G','구미 각성','nine',9,'nine'],
 [7,'종막','새벽의 방울','ash',3,'dawn']
];
library.forEach(([n,k,t,z,g,event])=>{
 const b=document.createElement('button');b.style.setProperty('--image','url(art/'+['night','climax','cinema'][n>>2]+'.webp)');
 b.style.setProperty('--pos','center '+(n%4)*100/3+'%');b.innerHTML='<small>'+k+'</small>'+t;$('#cards').appendChild(b);
 b.onclick=()=>{
  if(!demo)main=structuredClone(snapshot());
  closePanel($('#gallery'));Mix.unlock();resetView();demo=true;
  s=fresh();s.balls=100;s.wallet=5000;preset=false;seat();
  if(z==='face'){s.set=2;s.correct=4;s.life=1}
  if(z==='gate')s.charm=1;
  if(z==='nine')s.set=2;
  zone(z,g,event);play()
 }
});
$('#resume').onclick=()=>{
 closePanel($('#gallery'));if(!main)return;
 resetView();demo=false;restore(main);home=main.home;main=null;
 if(home)ready();else play()
};
$('#again').onclick=()=>{
 closePanel($('#confirm'));resetView();preset=false;seat();s=fresh();if(demo)s.balls=100;
 play();save()
};
$('#reset').onclick=()=>{
 $('#confirm p').textContent=(demo?'체험':'현재 게임')+'의 메달과 진행 기록을 지우고 서막으로 돌아갑니다.';
 openPanel('#confirm')
};
$('#tour').onclick=$('#demo').onclick=()=>openPanel('#gallery');
$('#help').onclick=()=>openPanel('#info');
$('#begin').onclick=()=>{Mix.unlock();play()};
$('#skip').onclick=$('#push').onclick=()=>{Mix.unlock();advance()};
leverKey.onclick=e=>{if(!dragged||e.detail===0)start();dragged=false};
buttons.forEach((b,i)=>b.onclick=()=>pressStop(i));
$('#insert').onclick=()=>{Mix.unlock();if(insert()){meter();message('메달 50장 투입');save()}};
$('#bet').onclick=()=>{
 Mix.unlock();if(!prepare())return;
 preset=true;Mix.fx('coin');meter();message('메달 3장 준비 완료');save()
};
window.addEventListener('keydown',e=>{
 if(paused||e.metaKey||e.ctrlKey||e.altKey)return;
 const key=e.code;
 if(key==='Space'){
  if(e.target.matches('button:focus-visible')&&e.target.matches('#sound,#reset,#demo,#help,#expand,#bet,#insert,#tour')&&/keyboard/.test(document.body.dataset.input||''))return;
  e.preventDefault();if(!e.repeat)start()
 }else if(/^(Digit|Numpad)[123]$/.test(key)){e.preventDefault();if(!e.repeat)pressStop(+key.at(-1)-1)}
 else if(key==='Tab')document.body.dataset.input='keyboard'
});
window.addEventListener('pointerdown',()=>document.body.dataset.input='pointer');
function soundLamp(){
 const key=$('#sound');key.title=Mix.muted()?'소리 켜기':'소리 끄기';
 key.setAttribute('aria-label',key.title);key.setAttribute('aria-pressed',String(!Mix.muted()))
}
$('#sound').onclick=()=>{Mix.toggle();soundLamp();if(!Mix.muted())Mix.fx('chime')};
all('#mixer [data-bus]').forEach((r,i)=>{
 r.value=Math.round(100*Mix.levels[i]);r.nextElementSibling.textContent=r.value+'%';
 r.oninput=()=>{r.nextElementSibling.textContent=r.value+'%';Mix.update(i,+r.value/100)}
});
function reduce(){
 Stage.still(calm);document.body.classList.toggle('calm',calm);$('#calm').checked=calm
}
try{calm=JSON.parse(localStorage.getItem('rei.still'))??calm}catch{}
$('#calm').onchange=e=>{calm=e.target.checked;reduce();try{localStorage.setItem('rei.still',JSON.stringify(calm))}catch{}};
load();reduce();soundLamp();clearLamps();ready();Mix.warm();
window.addEventListener('resize',()=>message($('#msg').textContent));

