'use strict';
// Project a layered stage onto the LCD. Backplates, foreground geometry, particles,
// lettering and the push seal have independent movement and depth.
const Stage=(()=>{
 const canvas=document.querySelector('#film'),c=canvas.getContext('2d',{alpha:false});
 const sheets=['night','climax','cinema','mark'].map((name,i)=>{
  const im=new Image();im.src='art/'+name+'.webp';if(i===3)im.onload=()=>matte(im);
  return im
 });
 let marks;
 function matte(im){
  const m=document.createElement('canvas');m.width=im.width;m.height=im.height;const x=m.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0);
  const a=x.getImageData(0,0,m.width,m.height),d=a.data;
  for(let j=0;j<d.length;j+=4){
   const u=Math.min(1,Math.max(0,(Math.max(d[j],d[j+1],d[j+2])-14)/68));
   d[j+3]=u*255;if(u>.05){d[j]/=u;d[j+1]/=u;d[j+2]/=u}
  }x.putImageData(a,0,0);marks=m;
 }
 let H=400,W=1000,scene={plate:0,title:true},since=0,clock=0,last=0,t=0,jolt=0,flash=0,cut=0,fade=0,stop=0,slow=false,hold=false,parts=[],prompt=false;
 const tau=2*Math.PI,rnd=Math.random,sin=Math.sin,cos=Math.cos;
 const dust=Array.from({length:145},(_,i)=>[rnd(),rnd(),rnd(),rnd()*6.28]);
 const cracks=Array.from({length:14},(_,i)=>{
  const a=tau*(i+rnd()*.7)/14;
  return Array.from({length:10},(_,j)=>{const p=j? a+(rnd()-.5)*.29:a;return [cos(p)*j*72,sin(p)*j*72]})
 });
 new ResizeObserver(([e])=>{const {width:w,height:h}=e.contentRect;const dpr=Math.min(2.6,devicePixelRatio||1,1640/w);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);H=h/w*W}).observe(canvas);
 function plate(n,scale=1,sx=0,sy=0){
  const im=sheets[n>>2];if(!im?.naturalWidth)return;
  const sh=im.naturalHeight/4,sw=im.naturalWidth,ratio=Math.max(W/sw,H/(sh-5))*scale;
  const w=sw*ratio,h=(sh-5)*ratio,focal=[.635,.5,.665,.64,.5,.5,.63,.52,.5,.45,.72,.62][n];
  const left=Math.min(0,Math.max(W-w,(W-w)*focal+sx)),top=Math.min(0,Math.max(H-h,(H-h)*(n===0?.36:.43)+sy));
  c.drawImage(im,0,sh*(n%4)+2,sw,sh-5,left,top,w,h);
 }
 function glow(x,y,r,col,power=.8){
  const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'transparent');c.save();c.globalAlpha=power;c.globalCompositeOperation='lighter';c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore()
 }
 function veil(x,y,w,h,stops,horizontal=false){const g=c.createLinearGradient(x,y,horizontal?x+w:x,horizontal?y:y+h);stops.forEach(([k,v])=>g.addColorStop(k,v));c.fillStyle=g;c.fillRect(x,y,w,h)}
 function emblem(k,x,y,w){
  if(!marks)return;
  const sh=marks.height/3,h=w*(k===0?.336:.318);
  c.save();c.translate(x,y);c.rotate(-.052);
  c.shadowColor='#10010b';c.shadowBlur=15;c.shadowOffsetY=6;
  c.drawImage(marks,0,sh*k,marks.width,sh,-w/2,-h/2,w,h);
  c.restore()
 }
 function foil(str,x,y,size,color=0){
  c.save();c.translate(x,y);c.transform(1,-.05,-.12,1,0,0);c.font='1000 '+size+'px "Hiragino Mincho ProN","Yu Mincho","Apple SD Gothic Neo",serif';c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';
  const g=c.createLinearGradient(0,-size*.5,0,size*.44);['#fffbe2','#fff',color?'#8ffeff':'#ffda50',color?'#006ac1':'#ea4c06',color?'#71dfff':'#ffb719','#ffffcb'].forEach((a,i)=>g.addColorStop([0,.23,.45,.52,.84,1][i],a));
  c.shadowColor=color?'#082381':'#480308';c.shadowOffsetY=7;c.shadowBlur=10;c.lineWidth=size*.13;c.strokeStyle='#110108';c.strokeText(str,0,0,906);c.shadowBlur=c.shadowOffsetY=0;c.lineWidth=size*.077;c.strokeStyle='#fff6af';c.strokeText(str,0,0,906);
  c.lineWidth=size*.043;c.strokeStyle=color?'#281473':'#6f0700';c.strokeText(str,0,0,906);c.fillStyle=g;c.fillText(str,0,0,906);c.restore()
 }
 function sparks(x=.5,y=.5,count=65,glass=false){
  for(let i=0;i<count;i++){let a=tau*rnd(),vel=75+rnd()*790;
   parts.push({x:x*W,y:y*H,vx:cos(a)*vel,vy:sin(a)*vel-(glass?225:80),a,spin:6*rnd()-3,glass,r:glass?8+rnd()*65:2+rnd()*7,age:0,life:.27+rnd()*(glass?1.14:.76),hue:rnd()})
  }
  if(parts.length>340)parts.splice(0,parts.length-340)
 }
 function hit(kind='shock'){
  jolt=kind==='glass'?24:kind==='win'||kind==='mega'?16:9;flash=kind==='glass'?.87:kind==='mega'?.68:.31;
  sparks(.5,.52,kind==='glass'?105:75,kind==='glass');
  if(kind==='slash')cut=.62;
 }
 function fly(d){
  c.save();
  for(const p of parts){
   p.age+=d;p.vy+=d*(p.glass?1200:310);p.y+=p.vy*d;p.x+=p.vx*d;p.a+=p.spin*d;
   c.save();c.translate(p.x,p.y);c.rotate(p.glass?p.a:Math.atan2(p.vy,p.vx));c.globalAlpha=Math.max(0,1-p.age/p.life);
   if(p.glass){c.scale(cos(8*p.age+p.spin),1);c.fillStyle=p.hue<.5?'#f1eeffba':'#816beeae';c.strokeStyle='white';c.lineWidth=2;c.beginPath();c.moveTo(-p.r,0);c.lineTo(p.r*.58,p.r*.47);c.lineTo(p.r,-p.r*.31);c.closePath();c.fill();c.stroke()}
   else{c.globalCompositeOperation='lighter';c.fillStyle=p.hue<.5?'#ff8919':'#fff6ae';c.fillRect(-p.r,0,p.r*2.5,p.r*.35)}
   c.restore()
  }c.restore();parts=parts.filter(p=>p.age<p.life)
 }
 function atmosphere(mode){
  const energetic=['rush','gold','fight','gate'].includes(mode),cold=['omen','fight'].includes(mode);
  c.save();
  for(let i=0;i<(energetic?132:58);i++){
   const [a,b,z,p]=dust[i],v=z*z+.12;
   if(energetic&&i>50){
    const angle=tau*a,f=(b+t*(.45+.87*z))%1,m=f*f;
    const x=500+cos(angle)*780*m,y=H*.45+sin(angle)*H*1.13*m;
    c.strokeStyle=mode==='rush'&&i%2?'#9effff':'#ffe894';c.globalAlpha=.4*f;c.lineWidth=.64+3*m;c.beginPath();c.moveTo(x,y);c.lineTo(x+cos(angle)*130*m,y+sin(angle)*H*.16*m);c.stroke();continue;
   }
   if(mode==='day'||mode==='festival'||scene.title){
    if(i%2===1){const x=((a+t*v*.092)%1)*1100-50,y=((b+t*v*.097)%1)*H+sin(t+p)*15;
     c.save();c.translate(x,y);c.rotate(p+t*v*2.5);c.globalAlpha=.76;c.fillStyle=i%3?'#ffb0bb':'#fff5eb';
     c.beginPath();c.ellipse(0,0,10*v,Math.abs(cos(t*2+p))*5*v,0,0,tau);c.fill();c.restore();continue}
   }
   const x=a*W+sin(t+p)*v*47,y=(1-(b+v*t*.23)%1)*H;
   c.globalAlpha=(.55+.43*sin(t*(1+z)+p))*Math.min(1,y/50);
   c.fillStyle=cold?'#88ddff':i%3?'#fff295':'#ff7927';c.fillRect(x,y,3*v+1,6*v+1)
  }c.restore()
 }
 // Firework trajectories share initial speed with a soft drag factor, then fall.
 function hanabi(x,y,k,color,phase){
  const sec=(t+phase)%3.9;
  c.save();c.globalCompositeOperation='lighter';
  if(sec<.42){
   c.globalAlpha=.6;c.lineWidth=1.8;c.strokeStyle='#ffbd44';c.beginPath();c.moveTo(x,y+H*(.42-sec)*1.9);c.lineTo(x,y+H*(.49-sec)*1.9);c.stroke()
  }else if(sec<2.35){
   const a=sec-.42,r=k*(1-Math.exp(-2.75*a));
   glow(x,y,86,color,.88*Math.exp(-a*5));
   for(let i=0;i<81;i++){
    const p=i*2.39996,j=1-(i%5)*.133;
    const u=x+cos(p)*r*j,v=y+sin(p)*r*j+38*a*a;
    c.strokeStyle=i%4?color:'#fff7ac';c.globalAlpha=Math.min(1,(2.35-sec)*.7)*(.66+.28*cos(10*a+i));c.beginPath();c.lineWidth=i%4?2.2:3.1;c.moveTo(u,v);
    c.lineTo(u-cos(p)*j*(k-r)*.37,v-sin(p)*j*(k-r)*.37-6*a);c.stroke();
   }
  }c.restore()
 }
 // A projected procession of vermilion lintels flies past during the chase.
 function passage(){
  c.save();c.translate(456,H*.55);c.globalCompositeOperation='lighter';
  for(let i=0;i<4;i++){
   const z=(i/4+t*.48)%1,q=.057/(1.07-z);
   c.save();c.globalAlpha=.04+.41*z*z;c.scale(2.3*q,2.3*q*H/440);
   c.strokeStyle='#fc3508';c.lineWidth=22;
   c.beginPath();c.moveTo(-421,371);c.lineTo(-391,-222);c.moveTo(421,371);c.lineTo(391,-222);c.moveTo(-493,-154);c.lineTo(493,-154);c.moveTo(-551,-266);c.bezierCurveTo(-400,-216,400,-216,551,-266);c.stroke();
   c.strokeStyle='#ffbe45';c.lineWidth=3;c.stroke();c.restore()
  }c.restore()
 }
 function fireTrail(i,count,mode,fast){
  const gold=mode==='gold'||mode==='festival',r=mode==='festival'?1:.75;
  const shift=t*(fast?2.35:.98)+i*tau/count;
  const point=u=>{
   const f=shift-u;
   if(mode==='festival')return [108+136*i+31*sin(f),H*(.6+.1*cos(f*1.54))-u*106];
   return [500+cos(f)*480,H*.51+H*.4*sin(f)*cos(.28*f+.4*i)-u*33]
  };
  const [x,y]=point(0);
  c.save();c.globalCompositeOperation='lighter';const shade=gold?'#ff8012':'#22caff';
  glow(x,y,70*r,shade,.68);
  for(let layer=0;layer<3;layer++){
   c.strokeStyle=layer===2?'#ffffec':shade;
   for(let j=0;j<17;j++){
    const f=j/17,v=(mode==='festival'?1:.68)*f,[a,b]=point(v),[h,k]=point(v+.063);
    c.lineWidth=(1-f)*[19,9,3][layer]*r;c.globalAlpha=(1-f)*[.13,.35,.84][layer];
    c.lineCap='round';c.beginPath();c.moveTo(a,b);c.lineTo(h+sin(11*v+shift*6)*f*6,k);c.stroke()
   }
  }
  c.fillStyle='white';c.globalAlpha=.86;c.beginPath();c.ellipse(x,y,9*r,12*r,.3*sin(t*2),0,tau);c.fill();c.restore()
 }
 function foreground(s){
  if(s.plate===8||s.plate===7){
   hanabi(202,H*.32,113,'#ffad4e',1.3);hanabi(839,H*.36,136,'#ff80c8',3.2)
  }
  if(s.style==='gate'&&s.dramatic)passage();
  const count=s.title||s.big||s.stamp!=null?0:s.style==='festival'?s.orbs||0:s.style==='omen'?2:s.dramatic&&s.style==='rush'?2:s.style==='gold'?3:0;
  for(let i=0;i<count;i++)fireTrail(i,count,s.style,s.dramatic)
 }
 function seal(){
  const radius=Math.min(H*.42,207);c.save();c.translate(500,H*.48);
  for(let i=0;i<3;i++){
   const r=radius*(1-.118*i);
   c.save();c.rotate(t*(i%2?-.58:.8));c.strokeStyle=i%2?'#ff7709':'#ffea92';c.shadowColor='#ff5606';c.shadowBlur=6;
   c.lineWidth=i?3:6;c.setLineDash(i===1?[3,5,18,4]:[]);
   c.beginPath();c.arc(0,0,r,0,tau);c.stroke();c.setLineDash([]);
   for(let j=0;j<12;j++){c.rotate(tau/12);c.strokeRect(-r*.04,r*.94,r*.08,r*.08)}
   if(i===2){c.beginPath();for(let q=0;q<=5;q++)c.lineTo(r*sin(q*tau*2/5),r*cos(q*tau*2/5));c.stroke()}
   c.restore()
  }c.restore()
 }
 function fracture(n){
  c.save();c.translate(500,H*.49);c.strokeStyle='#f4efff';c.shadowBlur=5;c.shadowColor='#5100ff';
  for(const branch of cracks.slice(0,n*4+1)){c.beginPath();c.lineWidth=2;for(const [x,y] of branch)c.lineTo(x,y);c.stroke()}
  c.restore()
 }
 function streak(x,y,w,col){
  c.save();c.globalCompositeOperation='lighter';c.translate(x,y);c.scale(1,.034);glow(0,0,w,col);c.restore()
 }
 function render(now){
  requestAnimationFrame(render);if(hold){last=now;return}
  if(now-last< (slow?55:15))return;
  const d=Math.min(.06,(now-last)/1e3);last=now;clock+=d;t=slow?0:clock;
  const s=scene,age=clock-since;
  c.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);c.fillStyle='#08030b';c.fillRect(0,0,W,H);
  c.save();
  if(!slow&&jolt>.25){c.translate((rnd()-.5)*jolt,(rnd()-.5)*jolt);c.translate(-12,-H*.012);c.scale(1.024,1.024)}
  jolt*=Math.exp(-10*d);
  if(s.plate>=0){
   const z=slow?1:s.title?1.034+.023*cos(t*.53):s.dramatic?1+Math.min(.13,.042*age)+.2*Math.exp(-12*age):1.035+.024*sin(t*.61);
   plate(s.plate,z,slow?0:sin(t*.64)*12,0);
   if(!slow){atmosphere(s.style);foreground(s)}
   if(s.style==='fight'||s.style==='omen'){
    const k=Math.sin(t*3.4);
    glow(s.plate===4?508:730,H*.5,130,'#7427ee',.33+.15*k);
    if(!slow&&k>.52){
     c.save();c.globalAlpha=.5*(k-.52);c.strokeStyle='#c2eaff';c.shadowColor='#6000ff';c.shadowBlur=12;c.lineWidth=3;c.beginPath();
     for(let j=0;j<=23;j++)c.lineTo(500+sin(t*3)*153*(1-j/23)+sin(j*31+t*24)*29,j*H/23);
     c.stroke();c.restore()
    }
   }
   if(s.plate===11)glow(540,H*.48,75,'#ffa621',.37+.3*sin(t*4));
   if(s.style==='gold'){glow(234,H*.32,157,'#ff9326',.23+.11*cos(t*5));streak(170,H*.32,206,'#ffbb33')}
   if(s.title){
    veil(0,0,630,H,[[0,'#1c0205b2'],[.65,'#17030588'],[1,'transparent']],true);
    veil(0,H*.4,W,H*.6,[[0,'transparent'],[1,'#10000590']]);
    emblem(0,276,H*.324,508+4*sin(t*1.52));streak(278,H*.533,231,'#ffb631');
   }else if(s.dim){c.fillStyle='rgba(10,0,14,'+s.dim+')';c.fillRect(0,0,W,H)}
  }
  if(s.cracks)fracture(s.cracks);
  if(s.stamp!=null||s.big){
   const zoom=slow?1:1+1.3*Math.exp(-age*12)-.14*Math.exp(-((age-.184)**2)/.007);
   glow(500,H*.47,290,s.blue?'#0039a8':'#ff6300',.42);
   if(s.stamp!=null)emblem(s.stamp,500,H*.45,Math.min(833,H*1.81)*zoom);
   else foil(s.big,500,H*.45,Math.min(174,H*.385)*zoom,s.blue);
   streak(((age*.81)%1)*1360-200,H*.48,164,'#fff1af')
  }
  if(cut>0&&!slow){
   const u=1-cut/.62;cut-=d;
   c.save();c.translate(500,H*.5);c.rotate(-.086);
   const half=H*.315*Math.min(1,u*10,(1-u)*7);c.beginPath();c.rect(-550,-half,1100,2*half);c.clip();
   c.translate(-500,-H*.5);plate(5,1.19,Math.sin(u*3.14)*40,0);c.restore();
   c.save();c.translate(500,H*.5);c.rotate(-.086);c.fillStyle='#fffca5';c.shadowColor='#ff7b08';c.shadowBlur=14;c.fillRect(-550,half,1100,4);c.fillRect(-550,-half,1100,4);c.restore()
  }
  if(prompt){c.fillStyle='#0b000734';c.fillRect(0,0,W,H);seal()}
  if(!slow)fly(d);
  c.restore();
  if(flash>.002&&!slow){c.fillStyle='rgba(255,234,200,'+flash+')';c.fillRect(0,0,W,H);flash*=Math.exp(-10*d)}
  if(fade>0){c.fillStyle='rgba(12,0,7,'+Math.min(1,fade)+')';c.fillRect(0,0,W,H);fade-=d*2.5}
 }
 requestAnimationFrame(render);
 return {set(s){scene=s;since=clock;if(s.fade)fade=.92;else fade=0},hit,sparks,still(v){slow=v;cut=flash=0;parts=[]},pause(v){hold=v},prompt(v){prompt=v},clear(){prompt=false;cut=flash=fade=jolt=0;parts=[]}}
})();

