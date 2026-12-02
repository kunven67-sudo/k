'use strict';
// ===================== setup =====================
const cv=document.getElementById('c'),g=cv.getContext('2d');
let W=0,H=0,U=1;const SET={vol:.9,quality:1};try{Object.assign(SET,JSON.parse(localStorage.getItem('au_set')||'{}'))}catch(e){}
function resize(){const d=Math.min(devicePixelRatio||1,2)*SET.quality;cv.width=Math.round(innerWidth*d);cv.height=Math.round(innerHeight*d);W=cv.width;H=cv.height;U=H/720}
addEventListener('resize',resize);resize();
const mobile=matchMedia('(pointer:coarse)').matches||'ontouchstart' in window;
const rnd=(a,b)=>a+Math.random()*(b-a),pick=a=>a[Math.random()*a.length|0],clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
function shuffle(a){for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a}

// ===================== assets =====================
const IMG={};const IMGS=['skeld.jpg','img/crew.png','img/logo.png','img/stars.png','img/menucrew.png','img/shh_bg.png','img/shh_crew.png','img/shh_hand.png','img/shh_text.png','img/dis_bg.png','img/dis_text.png','img/dis_l.png','img/dis_r.png',
 'img/b_use.png','img/b_kill.png','img/b_report.png','img/b_sabotage.png','img/b_vent.png','img/b_map.png','img/b_gear.png','img/b_close.png','img/b_lights.png','img/b_playagain.png','img/b_quit.png','img/b_taskbar.png',
 'img/t_wires.png','img/t_cardreader.png','img/t_card.png','img/t_wallet.png','img/t_cardbg.png','img/t_weapons.png','img/t_ast1.png','img/t_ast2.png','img/t_ast3.png','img/t_shields.png','img/t_hex.png','img/t_upload.png','img/t_garbage.png','img/t_medscan.png'];
let MAP=null,CREW=null,MASK=null,MW=0,MH=0;let loadN=0;
function loadImg(p){return new Promise((res,rej)=>{const im=new Image();im.onload=()=>{IMG[p.replace(/^img\//,'').replace(/\.(png|jpg)$/,'')]=im;loadN++;res()};im.onerror=()=>rej(new Error('missing '+p));im.src='assets/'+p})}
async function loadAll(){await Promise.all(IMGS.map(loadImg));MAP=await (await fetch('assets/map.json')).json();CREW=await (await fetch('assets/crew.json')).json();
  const wm=await new Promise(r=>{const im=new Image();im.onload=()=>r(im);im.src='assets/walk.png'});MW=wm.width;MH=wm.height;const c=document.createElement('canvas');c.width=MW;c.height=MH;const x=c.getContext('2d');x.drawImage(wm,0,0);const d=x.getImageData(0,0,MW,MH).data;MASK=new Uint8Array(MW*MH);for(let i=0;i<MW*MH;i++)MASK[i]=d[i*4]>128?1:0;
  buildGrid()}
// ===================== audio =====================
let AC=null,master=null;const BUF={};const SNDS=['reveal','kill','report','meeting','vent','chat','task','crewwin','impwin','alarm','eject','walk','spawn','door','roundstart','deny'];
function initAudio(){if(AC)return;try{AC=new (window.AudioContext||window.webkitAudioContext)();master=AC.createGain();master.gain.value=SET.vol;master.connect(AC.destination);for(const n of SNDS)fetch('assets/snd/'+n+'.ogg').then(r=>r.arrayBuffer()).then(b=>AC.decodeAudioData(b)).then(d=>BUF[n]=d).catch(()=>{})}catch(e){}}
let walkSrc=null;
function sfx(n,v=1,r=1){if(!AC||!BUF[n])return null;const s=AC.createBufferSource();s.buffer=BUF[n];s.playbackRate.value=r;const gn=AC.createGain();gn.gain.value=v;s.connect(gn).connect(master);s.start();return {s,gn}}
function setWalking(on){if(on&&!walkSrc&&BUF.walk){walkSrc=sfx('walk',.35,1);if(walkSrc)walkSrc.s.loop=true}else if(!on&&walkSrc){try{walkSrc.s.stop()}catch(e){}walkSrc=null}}

// ===================== crew colors (real game colors) =====================
const COLORS=[['Red','#C51111','#7A0838'],['Blue','#132ED1','#09158E'],['Green','#117F2D','#0A4D2E'],['Pink','#ED54BA','#AB2BAD'],['Orange','#EF7D0D','#B33E15'],['Yellow','#F5F557','#C38823'],['Black','#3F474E','#1E1F26'],['White','#D6E0F0','#8394BF'],['Purple','#6B2FBB','#3B177C'],['Cyan','#38FEDC','#24A8BE']];
const hex=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
const SHEETS={};
function colorSheet(ci){if(SHEETS[ci])return SHEETS[ci];const src=IMG.crew;const c=document.createElement('canvas');c.width=src.width;c.height=src.height;const x=c.getContext('2d');x.drawImage(src,0,0);const im=x.getImageData(0,0,c.width,c.height);const d=im.data;
  const body=hex(COLORS[ci][1]),shad=hex(COLORS[ci][2]),vis=[149,202,220];
  for(let i=0;i<d.length;i+=4){if(!d[i+3])continue;const r=d[i]/255,gg=d[i+1]/255,b=d[i+2]/255;for(let k=0;k<3;k++)d[i+k]=Math.min(255,body[k]*r+shad[k]*b+vis[k]*gg)}
  x.putImageData(im,0,0);return SHEETS[ci]=c}

// ===================== map / walking =====================
const S=4;// world px per mask px
const walkable=(x,y)=>{const mx=x/S|0,my=y/S|0;return mx>=0&&my>=0&&mx<MW&&my<MH&&MASK[my*MW+mx]===1};
const FOOT=18;
function canStand(x,y){return walkable(x,y)&&walkable(x-FOOT,y)&&walkable(x+FOOT,y)&&walkable(x,y-8)&&walkable(x,y+6)}
// coarse grid for bots: 1 cell = 2 mask px = 8 world px
let GW,GH,GRID;
function buildGrid(){GW=MW>>1;GH=MH>>1;GRID=new Uint8Array(GW*GH);for(let y=0;y<GH;y++)for(let x=0;x<GW;x++){let ok=1;for(let dy=-2;dy<=3&&ok;dy++)for(let dx=-2;dx<=3;dx++){const mx=x*2+dx,my=y*2+dy;if(mx<0||my<0||mx>=MW||my>=MH||!MASK[my*MW+mx]){ok=0;break}}GRID[y*GW+x]=ok}}
function nearestOpen(cx,cy){if(GRID[cy*GW+cx])return [cx,cy];for(let r=1;r<30;r++)for(let dy=-r;dy<=r;dy++)for(let dx=-r;dx<=r;dx++){const x=cx+dx,y=cy+dy;if(x>=0&&y>=0&&x<GW&&y<GH&&GRID[y*GW+x])return [x,y]}return [cx,cy]}
function findPath(ax,ay,bx,by){const C=8;let [sx,sy]=nearestOpen(ax/C|0,ay/C|0),[tx,ty]=nearestOpen(bx/C|0,by/C|0);const N=GW*GH;const prev=new Int32Array(N).fill(-1);const q=new Int32Array(N);let h=0,t=0;const s=sy*GW+sx,e=ty*GW+tx;q[t++]=s;prev[s]=s;
  while(h<t){const c=q[h++];if(c===e)break;const cx=c%GW,cy=(c/GW)|0;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){const nx=cx+dx,ny=cy+dy;if(nx<0||ny<0||nx>=GW||ny>=GH)continue;const n=ny*GW+nx;if(prev[n]!==-1||!GRID[n])continue;if(dx&&dy&&(!GRID[cy*GW+nx]||!GRID[ny*GW+cx]))continue;prev[n]=c;q[t++]=n}}
  if(prev[e]===-1)return [{x:bx,y:by}];const pts=[];let c=e;while(c!==s){pts.push({x:(c%GW)*C+4,y:((c/GW)|0)*C+4});c=prev[c]}pts.reverse();
  const out=[];for(let i=0;i<pts.length;i+=4)out.push(pts[i]);out.push({x:bx,y:by});return out}
const ROOM=n=>MAP.rooms.find(r=>r.name===n);
function roomAt(x,y){for(const r of MAP.rooms){const [x0,y0,x1,y1]=r.box;if(x>=x0&&x<=x1&&y>=y0&&y<=y1&&walkable(x,y))return r.name}return 'Hallway'}
function spotIn(room,dx,dy){const r=ROOM(room);let x=r.c[0]+dx,y=r.c[1]+dy;for(let k=0;k<40&&!canStand(x,y);k++){x+= (r.c[0]-x)*.15;y+=(r.c[1]-y)*.15}return {x,y}}

// ===================== tasks / vents / button =====================
const TASKDEF=[['wires','Electrical',-60,-120,'Fix Wiring'],['wires','Admin',-150,-60,'Fix Wiring'],['wires','Navigation',-40,-80,'Fix Wiring'],['wires','Cafeteria',-330,-300,'Fix Wiring'],
 ['card','Admin',150,60,'Swipe Card'],['asteroids','Weapons',10,10,'Clear Asteroids'],['shields','Shields',40,20,'Prime Shields'],['download','Cafeteria',330,-300,'Download Data'],['download','Communications',0,-40,'Download Data'],
 ['upload','Admin',60,-110,'Upload Data'],['garbage','Cafeteria',360,260,'Empty Garbage'],['garbage','O2',-40,50,'Empty Garbage'],['scan','MedBay',50,90,'Submit Scan']];
let TASKS=[];const VENTDEF=[['Upper Engine',60,90,'A'],['Reactor',20,-80,'A'],['Lower Engine',60,-90,'A'],['MedBay',-80,-60,'B'],['Security',10,60,'B'],['Electrical',90,80,'B'],['Cafeteria',420,-80,'C'],['Admin',120,-40,'C'],['Weapons',-60,60,'D'],['Navigation',-70,40,'D'],['Shields',-60,-60,'D']];
let VENTS=[],BUTTON=null,LIGHTS=null;
function setupSpots(){TASKS=TASKDEF.map(([type,room,dx,dy,name],i)=>({i,type,room,name,...spotIn(room,dx,dy)}));VENTS=VENTDEF.map(([room,dx,dy,net])=>({room,net,...spotIn(room,dx,dy)}));const c=ROOM('Cafeteria');BUTTON={x:c.c[0],y:c.c[1]+40};LIGHTS=spotIn('Electrical',120,-130)}

// ===================== game state =====================
let scene='load',P=[],me=null,bodies=[],cam={x:0,y:0},tmsg='',tmsgT=0,lightsOut=0,sabCD=0,meetingsLeft=1,gameT=0,overlay=null,introT=0,meeting=null,eject=null,result=null,mapOpen=false,paused=false,shake=0,killFlash=null;
const totalTasks=()=>P.filter(p=>!p.imp).reduce((s,p)=>s+p.tasks.length,0),doneTasks=()=>P.filter(p=>!p.imp).reduce((s,p)=>s+p.tasks.filter(t=>t.done).length,0);
function newGame(){gameT=0;bodies=[];lightsOut=0;sabCD=10;meeting=null;eject=null;result=null;overlay=null;mapOpen=false;meetingsLeft=1;
  const cols=shuffle([...Array(10).keys()]);const impIdx=shuffle([...Array(10).keys()]).slice(0,2);
  P=cols.map((ci,i)=>({id:i,ci,name:COLORS[ci][0],x:0,y:0,face:1,alive:true,imp:impIdx.includes(i),bot:i>0,anim:0,moving:false,tasks:[],path:[],goal:null,waitT:rnd(.5,2),killCD:12,inVent:false,ventCD:0,sus:{},seenKill:{},lastRoom:'Cafeteria',meetingUsed:false,ghost:false}));
  me=P[0];for(const p of P){if(!p.imp){p.tasks=shuffle(TASKS.slice()).filter((t,k,a)=>a.findIndex(o=>o.type==t.type&&o.room==t.room)==k).slice(0,5).map(t=>({t,done:false}))}else p.tasks=shuffle(TASKS.slice()).slice(0,5).map(t=>({t,done:false,fake:true}))}
  spawnAround();scene='intro';introT=0;sfx('roundstart',.9)}
function spawnAround(){const n=P.length;P.forEach((p,i)=>{const a=i/n*Math.PI*2;let x=BUTTON.x+Math.cos(a)*190,y=BUTTON.y-40+Math.sin(a)*150;if(!canStand(x,y)){x=BUTTON.x+Math.cos(a)*120;y=BUTTON.y+Math.sin(a)*100}p.x=x;p.y=y;p.path=[];p.goal=null;p.inVent=false;p.waitT=rnd(.3,2)})}
function aliveCrew(){return P.filter(p=>p.alive&&!p.imp)}function aliveImps(){return P.filter(p=>p.alive&&p.imp)}
function checkWin(){if(result)return true;const ai=aliveImps().length,ac=aliveCrew().length;
  if(ai===0){endGame('crew','All Impostors were found!');return true}if(ai>=ac){endGame('imp','The Impostors killed enough crewmates.');return true}
  if(doneTasks()>=totalTasks()){endGame('crew','The crew finished all their tasks!');return true}return false}
function endGame(win,why){result={win,why,t:0};scene='result';setWalking(false);const meWin=(win==='imp')===me.imp;sfx(win==='crew'?'crewwin':'impwin',.9);if(!meWin){}}

// ===================== input =====================
const K={};let pressed={};addEventListener('keydown',e=>{if(!K[e.code])pressed[e.code]=1;K[e.code]=1;initAudio()});addEventListener('keyup',e=>K[e.code]=0);
const joy={id:null,ox:0,oy:0,x:0,y:0};let taps=[];let drag=null;
function cpos(t){const r=cv.getBoundingClientRect();return {x:(t.clientX-r.left)*W/r.width,y:(t.clientY-r.top)*H/r.height}}
cv.addEventListener('touchstart',e=>{e.preventDefault();initAudio();for(const t of e.changedTouches){const p=cpos(t);const onBtn=hitButton(p);
  if(scene==='play'&&!overlay&&!mapOpen&&!onBtn&&p.x<W*.45&&joy.id===null){joy.id=t.identifier;joy.ox=p.x;joy.oy=p.y;joy.x=0;joy.y=0}else{taps.push(p);drag={id:t.identifier,x:p.x,y:p.y,sx:p.x,sy:p.y,down:true}}}},{passive:false});
cv.addEventListener('touchmove',e=>{e.preventDefault();for(const t of e.changedTouches){const p=cpos(t);if(t.identifier===joy.id){let dx=p.x-joy.ox,dy=p.y-joy.oy;const m=Math.hypot(dx,dy),R=70*U;if(m>R){dx*=R/m;dy*=R/m}joy.x=dx/R;joy.y=dy/R}else if(drag&&drag.id===t.identifier){drag.x=p.x;drag.y=p.y}}},{passive:false});
cv.addEventListener('touchend',e=>{e.preventDefault();for(const t of e.changedTouches){if(t.identifier===joy.id){joy.id=null;joy.x=joy.y=0}else if(drag&&drag.id===t.identifier){drag.down=false;drag.up=true}}},{passive:false});
cv.addEventListener('mousedown',e=>{initAudio();const p=cpos(e);taps.push(p);drag={id:'m',x:p.x,y:p.y,sx:p.x,sy:p.y,down:true}});
addEventListener('mousemove',e=>{if(drag&&drag.id==='m'&&drag.down){const p=cpos(e);drag.x=p.x;drag.y=p.y}});addEventListener('mouseup',()=>{if(drag&&drag.id==='m'){drag.down=false;drag.up=true}});

// ===================== HUD buttons =====================
let BTNS=[];
function layoutButtons(){const s=118*U,m=24*U;BTNS=[];if(scene!=='play'||overlay||mapOpen)return;
  BTNS.push({k:'map',x:W-70*U,y:62*U,r:40*U,img:'b_map'});BTNS.push({k:'gear',x:W-160*U,y:62*U,r:34*U,img:'b_gear'});
  const bx=W-m-s/2,by=H-m-s/2;
  if(me.imp&&me.alive){BTNS.push({k:'kill',x:bx-s-16*U,y:by,r:s/2,img:'b_kill'});BTNS.push({k:'sabotage',x:bx,y:by,r:s/2,img:'b_sabotage'});BTNS.push({k:'vent',x:bx-s-16*U,y:by-s-12*U,r:s/2,img:'b_vent'});BTNS.push({k:'report',x:bx,y:by-s-12*U,r:s/2,img:'b_report'});BTNS.push({k:'use',x:bx-2*(s+16*U),y:by,r:s/2,img:'b_use'})}
  else{BTNS.push({k:'use',x:bx,y:by,r:s/2,img:'b_use'});if(me.alive)BTNS.push({k:'report',x:bx-s-16*U,y:by,r:s/2,img:'b_report'})}}
function hitButton(p){for(const b of BTNS)if(Math.hypot(p.x-b.x,p.y-b.y)<b.r)return b;return null}

// ===================== player actions =====================
function nearest(list,from,maxD,f=()=>true){let best=null,bd=maxD;for(const o of list){if(!f(o))continue;const d=dist(o,from);if(d<bd){bd=d;best=o}}return best}
function useTarget(){if(me.inVent)return null;const t=me.tasks.find(t=>!t.done&&!t.fake&&dist(t.t,me)<90);if(t)return {k:'task',t};if(lightsOut>0&&dist(LIGHTS,me)<100&&(!me.imp||true))return {k:'lights'};
  if(me.alive&&dist(BUTTON,me)<130&&meetingsLeft>0&&!lightsOut)return {k:'button'};return null}
function killTarget(){if(!me.imp||!me.alive||me.inVent||me.killCD>0)return null;return nearest(P,me,125,p=>p!==me&&p.alive&&!p.imp&&!p.inVent)}
function bodyNear(who=me){return nearest(bodies,who,140)}
function ventNear(){return nearest(VENTS,me,90)}
function pressButton(k){if(!me)return;
  if(k==='map'){mapOpen=!mapOpen;return}if(k==='gear'){paused=true;return}
  if(k==='use'){const u=useTarget();if(!u){sfx('deny',.6);return}if(u.k==='task')openTask(u.t);else if(u.k==='lights')openLights();else if(u.k==='button'){meetingsLeft--;startMeeting(me,null)}}
  if(k==='report'){const b=bodyNear();if(b&&me.alive)startMeeting(me,b)}
  if(k==='kill'){const t=killTarget();if(t)doKill(me,t)}
  if(k==='vent'&&me.imp&&me.alive){if(me.inVent){me.inVent=false;sfx('vent',.7);me.ventCD=.5}else{const v=ventNear();if(v){me.inVent=v;me.x=v.x;me.y=v.y;sfx('vent',.7)}}}
  if(k==='sabotage'&&me.imp&&sabCD<=0&&!lightsOut){lightsOut=1;sabCD=35;sfx('alarm',.5);toast('Lights sabotaged!')}}
function toast(t,s=2.5){tmsg=t;tmsgT=s}
function doKill(k,v){v.alive=false;bodies.push({x:v.x,y:v.y,ci:v.ci,id:v.id,name:v.name,room:roomAt(v.x,v.y),t:gameT});k.x=v.x;k.y=v.y;k.killCD=26;
  // witnesses
  for(const w of P){if(w===k||w===v||!w.alive||w.imp||w.inVent)continue;const vis=lightsOut?170:430;if(dist(w,v)<vis&&dist(w,k)<vis+60){w.seenKill[k.id]=v.id}}
  if(v===me){me.ghost=true;killFlash={t:0,k:k.ci,v:v.ci};sfx('kill',1);shake=.4}else if(k===me||dist(me,v)<500)sfx('kill',k===me?1:.5);checkWin()}

// ===================== bots =====================
function botTick(p,dt){if(!p.alive||p===me)return;
  if(p.inVent){p.waitT-=dt;if(p.waitT<=0){const other=pick(VENTS.filter(v=>v.net===p.inVent.net&&v!==p.inVent));if(other&&Math.random()<.5){p.x=other.x;p.y=other.y}p.inVent=false;p.path=[];p.goal=null}return}
  p.killCD-=dt;
  // crewmate bots report bodies they see
  if(!p.imp){const b=nearest(bodies,p,lightsOut?170:420);if(b&&!meeting){startMeeting(p,b);return}
    if(lightsOut&&!p.goLights&&Math.random()<dt*.15){p.goLights=true;p.path=findPath(p.x,p.y,LIGHTS.x,LIGHTS.y);p.goal={k:'lights'}}}
  // impostor bots: kill when alone with a crewmate
  if(p.imp&&p.killCD<=0){const t=nearest(P,p,115,o=>o.alive&&!o.imp&&!o.inVent);if(t){const others=P.filter(o=>o.alive&&!o.imp&&o!==t&&dist(o,t)<420);if(others.length===0){doKill(p,t);p.path=[];p.goal=null;p.waitT=.3;
      if(Math.random()<.5){const v=nearest(VENTS,p,900);if(v){p.path=findPath(p.x,p.y,v.x,v.y);p.goal={k:'vent',v}}}return}}
    if(!p.hunt&&Math.random()<dt*.08){const prey=pick(aliveCrew());if(prey){p.hunt=prey;p.huntT=12}}}
  if(p.hunt){p.huntT-=dt;if(p.huntT<=0||!p.hunt.alive){p.hunt=null}else if(!p.path.length||Math.random()<dt*.6){p.path=findPath(p.x,p.y,p.hunt.x,p.hunt.y);p.goal={k:'hunt'}}}
  if(p.waitT>0){p.waitT-=dt;p.moving=false;if(p.waitT<=0&&p.goal&&p.goal.k==='task'){p.goal.task.done=true;p.goal=null;if(!p.imp)checkWin()}return}
  if(!p.path.length){
    if(p.goal&&p.goal.k==='task'){p.waitT=p.imp?rnd(2,4):rnd(3,7);return}
    if(p.goal&&p.goal.k==='lights'){if(lightsOut){fixLights(p)}p.goLights=false;p.goal=null}
    if(p.goal&&p.goal.k==='vent'){p.inVent=p.goal.v;p.waitT=rnd(2,5);p.goal=null;return}
    const todo=p.tasks.filter(t=>!t.done);let tgt=todo.length?pick(todo):null;
    if(tgt){p.goal={k:'task',task:tgt};p.path=findPath(p.x,p.y,tgt.t.x+rnd(-20,20),tgt.t.y+rnd(-10,10))}
    else{const r=pick(MAP.rooms);const sp=spotIn(r.name,rnd(-80,80),rnd(-60,60));p.goal={k:'wander'};p.path=findPath(p.x,p.y,sp.x,sp.y);p.waitT=rnd(1,4)}return}
  const tgt=p.path[0];const dx=tgt.x-p.x,dy=tgt.y-p.y,d=Math.hypot(dx,dy);const sp=300*dt;
  if(d<sp+2){p.x=tgt.x;p.y=tgt.y;p.path.shift()}else{p.x+=dx/d*sp;p.y+=dy/d*sp;p.face=dx<0?-1:dx>0?1:p.face}p.moving=d>1;if(p.moving)p.anim+=dt}
function fixLights(by){lightsOut=0;if(by===me||dist(by,me)<600)toast('Lights fixed')}

// ===================== meeting =====================
const CHAT=[];
function startMeeting(caller,body){if(meeting||result)return;setWalking(false);overlay=null;mapOpen=false;for(const p of P){p.path=[];p.goal=null;p.inVent=false;p.moving=false;p.hunt=null}
  meeting={caller,body,t:0,stage:'alert',votes:{},chat:[],sel:null,chatT:1.2,discuss:15,vote:25};CHAT.length=0;sfx(body?'report':'meeting',1);
  // build what bots will say
  const lines=[];const room=body?body.room:null;const said=new Set();
  if(body){lines.push([caller,pick([`${body.name} is dead in ${room}`,`Body in ${room}!`,`I found ${body.name} in ${room}`])])}else lines.push([caller,pick(['I called it, where is everyone?','Emergency meeting! Something is off','Who is sus?'])]);
  for(const p of P){if(!p.alive||p===me)continue;const w=Object.keys(p.seenKill);if(w.length){const k=P[w[0]];lines.push([p,pick([`I SAW ${k.name.toUpperCase()} KILL ${P[p.seenKill[w[0]]].name}!`,`It was ${k.name}, I watched it happen`])]);p.vote=k;said.add(p.id)}}
  for(const p of P){if(!p.alive||p===me||said.has(p.id))continue;if(Math.random()<.65){if(p.imp&&Math.random()<.45){const v=pick(aliveCrew().filter(c=>c!==p));if(v){lines.push([p,pick([`${v.name} was following me`,`${v.name} sus`,`I saw ${v.name} near ${room||'Electrical'}`])]);p.accuse=v}}
      else lines.push([p,pick(['Where?','I was doing tasks in '+roomAt(p.x,p.y),'Who was near there?','I have no info','skip?','I was with '+pick(P.filter(o=>o!==p&&o.alive)).name,'Not me'])])}}
  meeting.lines=lines;}
function botVote(p){const crew=aliveCrew();if(p.vote&&p.vote.alive)return p.vote.id;if(p.imp){if(Math.random()<.5){const acc=P.find(o=>o.accuse&&o.accuse.alive&&!o.accuse.imp);if(acc)return acc.accuse.id}return Math.random()<.6?'skip':pick(crew).id}
  // follow accusations a bit
  const cnt={};for(const [w,t] of meeting.lines){}for(const o of P){if(o.accuse&&o.accuse.alive)cnt[o.accuse.id]=(cnt[o.accuse.id]||0)+1}for(const o of P)if(o.vote&&o.vote.alive)cnt[o.vote.id]=(cnt[o.vote.id]||0)+3;
  let best='skip',bc=0;for(const k in cnt)if(cnt[k]>bc&&+k!==p.id){bc=cnt[k];best=+k}return bc>=3||(bc>=1&&Math.random()<.5)?best:'skip'}
function updMeeting(dt){const M=meeting;M.t+=dt;
  if(M.stage==='alert'&&M.t>2.6){M.stage='discuss';M.t=0}
  else if(M.stage==='discuss'||M.stage==='vote'){M.chatT-=dt;if(M.chatT<=0&&M.lines.length){const [p,t]=M.lines.shift();CHAT.push({ci:p.ci,name:p.name,t});sfx('chat',.6);M.chatT=rnd(1.2,2.6)}
    if(M.stage==='discuss'&&M.t>M.discuss){M.stage='vote';M.t=0;for(const p of P)if(p.alive&&p!==me)p.voteAt=rnd(2,M.vote-2)}
    if(M.stage==='vote'){for(const p of P){if(p.alive&&p!==me&&M.votes[p.id]===undefined&&M.t>p.voteAt){M.votes[p.id]=botVote(p);sfx('chat',.3,1.4)}}
      const voters=P.filter(p=>p.alive);if(M.t>M.vote||voters.every(p=>M.votes[p.id]!==undefined)){if(me.alive&&M.votes[me.id]===undefined)M.votes[me.id]='skip';M.stage='results';M.t=0}}}
  else if(M.stage==='results'&&M.t>3.2){const tally={};for(const k in M.votes){const v=M.votes[k];tally[v]=(tally[v]||0)+1}let top=null,tc=0,tie=false;for(const k in tally){if(tally[k]>tc){tc=tally[k];top=k;tie=false}else if(tally[k]===tc)tie=true}
    const out=(!tie&&top!=='skip'&&top!==null)?P[+top]:null;meeting=null;startEject(out,tie)}
  if(M&&M.stage==='discuss'||M&&M.stage==='vote')handleVoteTaps()}
let voteRects=[],confirmRect=null,skipRect=null;
function handleVoteTaps(){for(const t of taps){if(!me.alive)continue;if(meeting.stage!=='vote'||meeting.votes[me.id]!==undefined)continue;
  for(const r of voteRects){if(t.x>r.x&&t.x<r.x+r.w&&t.y>r.y&&t.y<r.y+r.h&&r.p.alive){meeting.sel=r.p.id}}
  if(skipRect&&t.x>skipRect.x&&t.x<skipRect.x+skipRect.w&&t.y>skipRect.y&&t.y<skipRect.y+skipRect.h)meeting.sel='skip';
  if(confirmRect&&meeting.sel!==null&&t.x>confirmRect.x&&t.x<confirmRect.x+confirmRect.w&&t.y>confirmRect.y&&t.y<confirmRect.y+confirmRect.h){meeting.votes[me.id]=meeting.sel;sfx('chat',.8,.8)}}}
function startEject(p,tie){scene='eject';eject={p,tie,t:0,imps:aliveImps().length-(p&&p.imp?1:0)};if(p)p.alive=false;bodies=[];sfx('eject',.9)}
function endEject(){scene='play';const e=eject;eject=null;spawnAround();for(const p of P){p.killCD=Math.max(p.killCD,15);p.seenKill={};p.vote=null;p.accuse=null}lightsOut=0;if(me.imp)me.killCD=15;if(!me.alive)me.ghost=true;checkWin()}

// ===================== task minigames =====================
function openTask(t){overlay={k:t.t.type,task:t,t:0,done:false,st:{}};const s=overlay.st;setWalking(false);
  if(t.t.type==='wires'){const cols=['#e62a2a','#2f53e6','#f2e23a','#e64ad2'];s.l=shuffle(cols.slice());s.r=shuffle(cols.slice());s.con={};s.dragI=null}
  if(t.t.type==='asteroids'){s.left=6;s.ast=[]}if(t.t.type==='shields'){s.hex=Array.from({length:7},(_,i)=>Math.random()<.6)}if(t.t.type==='card'){s.stage=0;s.cx=0}
  if(t.t.type==='download'||t.t.type==='upload'){s.prog=-1}if(t.t.type==='garbage'){s.prog=0}if(t.t.type==='scan'){s.prog=0}}
function openLights(){overlay={k:'lights',t:0,st:{sw:Array.from({length:5},()=>Math.random()<.5)}};if(overlay.st.sw.every(v=>v))overlay.st.sw[2]=false}
function finishTask(){if(overlay.task){overlay.task.done=true;sfx('task',.9)}overlay.done=true;overlay.closeT=.6;checkWin()}
function panelRect(w,h){const s=Math.min(W*.8/w,H*.82/h);return {x:(W-w*s)/2,y:(H-h*s)/2,s,w:w*s,h:h*s}}
function drawTask(dt){const o=overlay;o.t+=dt;g.fillStyle='rgba(0,0,0,.6)';g.fillRect(0,0,W,H);const s=o.st;let R;
  const closeB={x:0,y:0,r:30*U};
  if(o.k==='wires'){const im=IMG.t_wires;R=panelRect(im.width,im.height);g.drawImage(im,R.x,R.y,R.w,R.h);const ly=i=>R.y+R.h*(.19+i*.205),lx=R.x+R.w*.04,rx=R.x+R.w*.96;
    const ends=(i,side)=>({x:side?rx:lx,y:ly(i)});
    for(let i=0;i<4;i++){g.fillStyle=s.l[i];g.fillRect(lx-12*U,ly(i)-10*U,30*U,20*U);g.fillStyle=s.r[i];g.fillRect(rx-18*U,ly(i)-10*U,30*U,20*U)}
    const wire=(a,b,c)=>{g.strokeStyle='#000';g.lineWidth=20*U;g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();g.strokeStyle=c;g.lineWidth=13*U;g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke()};
    for(const i in s.con)wire(ends(+i,0),ends(s.con[i],1),s.l[i]);
    if(drag&&drag.down&&!o.done){if(s.dragI===null){for(let i=0;i<4;i++){const e=ends(i,0);if(Math.hypot(drag.sx-e.x,drag.sy-e.y)<50*U&&s.con[i]===undefined)s.dragI=i}}if(s.dragI!==null)wire(ends(s.dragI,0),{x:drag.x,y:drag.y},s.l[s.dragI])}
    if(drag&&drag.up&&s.dragI!==null){for(let j=0;j<4;j++){const e=ends(j,1);if(Math.hypot(drag.x-e.x,drag.y-e.y)<60*U&&s.r[j]===s.l[s.dragI]){s.con[s.dragI]=j;sfx('door',.5,1.6)}}s.dragI=null}
    if(!o.done&&Object.keys(s.con).length===4)finishTask()}
  else if(o.k==='card'){const bg=IMG.t_cardbg;R=panelRect(bg.width*1.4,bg.height);g.fillStyle='#4a4f57';g.fillRect(R.x,R.y,R.w,R.h);const rd=IMG.t_cardreader;const rw=R.w*.92,rh=rw*rd.height/rd.width;g.drawImage(rd,R.x+R.w*.04,R.y+R.h*.05,rw,rh);
    const slotY=R.y+R.h*.05+rh*.62,cw=R.w*.3,ch=cw*IMG.t_card.height/IMG.t_card.width;
    if(s.stage===0){const wl=IMG.t_wallet;const ww=R.w*.6;g.drawImage(wl,R.x+R.w*.2,R.y+R.h*.55,ww,ww*wl.height/wl.width);g.drawImage(IMG.t_card,R.x+R.w*.35,R.y+R.h*.5,cw,ch);txt('Tap the card',R.x+R.w/2,R.y+R.h*.95,22*U,'#fff','center');if(tapIn(R.x+R.w*.35,R.y+R.h*.5,cw,ch)){s.stage=1;s.cx=R.x+R.w*.08}}
    else{if(drag&&drag.down)s.cx=clamp(drag.x-cw/2,R.x+R.w*.04,R.x+R.w*.96-cw);g.drawImage(IMG.t_card,s.cx,slotY-ch*.55,cw,ch);txt(o.done?'ACCEPTED. THANK YOU.':'PLEASE SWIPE CARD',R.x+R.w*.5,R.y+R.h*.05+rh*.25,22*U,o.done?'#4f4':'#fff','center');
      if(!o.done&&s.cx>R.x+R.w*.95-cw-4)finishTask()}}
  else if(o.k==='asteroids'){const im=IMG.t_weapons;R=panelRect(im.width,im.height);g.drawImage(im,R.x,R.y,R.w,R.h);
    if(!o.done&&s.ast.length<3&&Math.random()<dt*1.2)s.ast.push({x:R.x+R.w,y:R.y+rnd(.15,.85)*R.h,v:rnd(.12,.22)*R.w,im:pick(['t_ast1','t_ast2','t_ast3']),r:rnd(.11,.16)*R.w,a:0});
    g.save();g.beginPath();g.rect(R.x,R.y,R.w,R.h);g.clip();for(const a of s.ast){a.x-=a.v*dt;a.a+=dt;const i=IMG[a.im];g.save();g.translate(a.x,a.y);g.rotate(a.a);g.drawImage(i,-a.r/2,-a.r/2*i.height/i.width,a.r,a.r*i.height/i.width);g.restore()}g.restore();
    for(const t of taps){for(const a of s.ast){if(Math.hypot(t.x-a.x,t.y-a.y)<a.r*.6){a.dead=1;s.left--;sfx('kill',.25,2)}}}s.ast=s.ast.filter(a=>!a.dead&&a.x>R.x-a.r);txt('Destroyed: '+(6-Math.max(0,s.left))+'/6',R.x+R.w/2,R.y+R.h*.96,22*U,'#cfc','center');if(!o.done&&s.left<=0)finishTask()}
  else if(o.k==='shields'){const im=IMG.t_shields;R=panelRect(im.width,im.height);g.drawImage(im,R.x,R.y,R.w,R.h);const hw=R.w*.2;const pos=[[0,-1],[-.87,-.5],[.87,-.5],[0,0],[-.87,.5],[.87,.5],[0,1]];
    pos.forEach(([a,b],i)=>{const x=R.x+R.w/2+a*hw*.9-hw/2,y=R.y+R.h/2+b*hw*.8-hw*.44;g.drawImage(IMG.t_hex,x,y,hw,hw*.87);if(s.hex[i]){g.fillStyle='rgba(230,40,40,.55)';g.beginPath();g.arc(x+hw/2,y+hw*.43,hw*.36,0,7);g.fill()}if(tapIn(x,y,hw,hw*.87)){s.hex[i]=false;sfx('door',.4,1.8)}});
    if(!o.done&&s.hex.every(v=>!v))finishTask()}
  else if(o.k==='download'||o.k==='upload'){const im=IMG.t_upload;R=panelRect(im.width,im.height);g.drawImage(im,R.x,R.y,R.w,R.h);const bx=R.x+R.w*.3,by=R.y+R.h*.75,bw=R.w*.4,bh=R.h*.1;
    if(s.prog<0){g.fillStyle='#5a8';g.fillRect(bx,by,bw,bh);txt(o.k==='upload'?'Upload':'Download',bx+bw/2,by+bh*.72,24*U,'#fff','center');if(tapIn(bx,by,bw,bh))s.prog=0}
    else{s.prog=Math.min(1,s.prog+dt/4.5);g.fillStyle='#222';g.fillRect(bx,by,bw,bh);g.fillStyle='#4f4';g.fillRect(bx,by,bw*s.prog,bh);txt(Math.floor(s.prog*100)+'%',bx+bw/2,by+bh*.72,22*U,'#fff','center');
      const f=(o.t*2)%1;g.fillStyle='#f0d29a';g.fillRect(R.x+R.w*(o.k==='upload'?.3:.62)+(o.k==='upload'?1:-1)*f*R.w*.28,R.y+R.h*.33-Math.sin(f*Math.PI)*R.h*.12,R.w*.06,R.h*.05);if(!o.done&&s.prog>=1)finishTask()}}
  else if(o.k==='garbage'){const im=IMG.t_garbage;R=panelRect(im.width,im.height);g.drawImage(im,R.x,R.y,R.w,R.h);const lx=R.x+R.w*.86,ly=R.y+R.h*.25,lh=R.h*.5;
    const holding=drag&&drag.down&&Math.abs(drag.sx-lx)<R.w*.12;if(holding)s.prog=Math.min(1,s.prog+dt/2.2);g.fillStyle='#333';g.fillRect(lx-8*U,ly,16*U,lh);g.fillStyle='#d33';g.beginPath();g.arc(lx,ly+(holding?lh:0),22*U,0,7);g.fill();
    g.fillStyle='rgba(120,90,60,.8)';g.fillRect(R.x+R.w*.1,R.y+R.h*(.2+.6*s.prog),R.w*.65,R.h*.6*(1-s.prog));txt('Hold the lever down',R.x+R.w/2,R.y+R.h*.97,22*U,'#fff','center');if(!o.done&&s.prog>=1)finishTask()}
  else if(o.k==='scan'){const im=IMG.t_medscan;R=panelRect(im.width,im.height);g.drawImage(im,R.x,R.y,R.w,R.h);s.prog=Math.min(1,s.prog+dt/6);txt('Scanning... '+Math.floor(s.prog*100)+'%',R.x+R.w*.55,R.y+R.h*.4,26*U,'#4f4','center');
    txt('ID: '+me.name.toUpperCase()+'  HT: 3ft 6in  BT: O-',R.x+R.w*.55,R.y+R.h*.66,20*U,'#4f4','center');if(!o.done&&s.prog>=1)finishTask()}
  else if(o.k==='lights'){R=panelRect(560,360);g.fillStyle='#3a3f47';g.fillRect(R.x,R.y,R.w,R.h);g.strokeStyle='#111';g.lineWidth=6*U;g.strokeRect(R.x,R.y,R.w,R.h);txt('ELECTRICAL: flip every switch on',R.x+R.w/2,R.y+R.h*.14,22*U,'#ffd','center');
    s.sw.forEach((on,i)=>{const x=R.x+R.w*(.1+i*.17),y=R.y+R.h*.3,w=R.w*.12,h=R.h*.5;g.fillStyle='#222';g.fillRect(x,y,w,h);g.fillStyle=on?'#4f4':'#933';g.fillRect(x+w*.15,on?y+h*.08:y+h*.52,w*.7,h*.4);if(tapIn(x,y,w,h)){s.sw[i]=!s.sw[i];sfx('door',.4,2)}});
    if(!o.done&&s.sw.every(v=>v)){overlay.done=true;overlay.closeT=.5;fixLights(me);sfx('task',.8)}}
  // close button
  if(R){closeB.x=R.x-36*U;closeB.y=R.y+20*U;g.drawImage(IMG.b_close,closeB.x-closeB.r,closeB.y-closeB.r,closeB.r*2,closeB.r*2);for(const t of taps)if(Math.hypot(t.x-closeB.x,t.y-closeB.y)<closeB.r*1.3)overlay=null}
  if(overlay&&overlay.done){overlay.closeT-=dt;if(overlay.closeT<=0)overlay=null}
  if(!me.alive&&!me.ghost)overlay=null}
function tapIn(x,y,w,h){for(const t of taps)if(t.x>x&&t.x<x+w&&t.y>y&&t.y<y+h)return true;return false}

// ===================== drawing helpers =====================
function txt(t,x,y,size,col='#fff',align='left',stroke=true){g.font=`900 ${size}px Arial Black,Arial,sans-serif`;g.textAlign=align;if(stroke){g.lineWidth=size*.22;g.strokeStyle='#000';g.lineJoin='round';g.strokeText(t,x,y)}g.fillStyle=col;g.fillText(t,x,y)}
function crewFrame(ci,kind,i){const sh=colorSheet(ci);const fr=CREW.f[kind][i%CREW.f[kind].length];return [sh,fr*CREW.cw,0,CREW.cw,CREW.ch]}
function drawCrew(p,sx,sy,sc,opts={}){const kind=opts.kind||(p.ghost&&!p.alive?'ghost':p.moving?'walk':'idle');const i=Math.floor((p.anim||0)*14);const [sh,x,y,w,h]=crewFrame(p.ci,kind,i);
  g.save();g.translate(sx,sy);if((opts.face||p.face)<0)g.scale(-1,1);if(opts.alpha!==undefined)g.globalAlpha=opts.alpha;g.drawImage(sh,x,y,w,h,-w*sc/2,-h*sc,w*sc,h*sc);g.restore()}

// ===================== world render =====================
const ZOOM=()=>H/540;
function w2s(x,y){const z=ZOOM();return [(x-cam.x)*z+W/2,(y-cam.y)*z+H/2]}
function drawWorld(){const z=ZOOM();g.fillStyle='#05060c';g.fillRect(0,0,W,H);
  const sx=cam.x-W/2/z,sy=cam.y-H/2/z;g.drawImage(IMG.skeld,sx,sy,W/z,H/z,0,0,W,H);
  // vents
  for(const v of VENTS){const [x,y]=w2s(v.x,v.y);g.fillStyle='#2a2d33';g.strokeStyle='#111';g.lineWidth=3*U;g.fillRect(x-26*z,y-14*z,52*z,28*z);g.strokeRect(x-26*z,y-14*z,52*z,28*z);g.fillStyle='#555a63';for(let k=0;k<4;k++)g.fillRect(x-22*z,y-10*z+k*6*z,44*z,3*z)}
  // emergency button marker (already on the table art)
  // tasks markers for me
  for(const t of me.tasks){if(t.done||t.fake||!me)continue;const [x,y]=w2s(t.t.x,t.t.y);const d=dist(t.t,me);if(d<700){g.fillStyle=d<90?'rgba(255,240,60,.95)':'rgba(255,240,60,.6)';g.beginPath();g.arc(x,y-30*z,9*z,0,7);g.fill();g.strokeStyle='#000';g.lineWidth=2*U;g.stroke()}}
  const vis=(me.imp?650:lightsOut?170:430);
  // bodies
  for(const b of bodies){if(dist(b,me)>vis+80&&me.alive)continue;const [x,y]=w2s(b.x,b.y);const [sh,fx,fy,fw,fh]=crewFrame(b.ci,'dead',0);g.drawImage(sh,fx,fy,fw,fh,x-fw*z*.6,y-fh*z*1.1,fw*z*1.2,fh*z*1.2)}
  // players sorted by y
  const list=P.filter(p=>(p.alive||p===me&&me.ghost||(!me.alive&&p.ghost))&&!p.inVent).sort((a,b)=>a.y-b.y);
  for(const p of list){if(p!==me&&me.alive&&dist(p,me)>vis+40&&!(me.imp&&p.imp))continue;if(!p.alive&&me.alive)continue;const [x,y]=w2s(p.x,p.y);
    g.fillStyle='rgba(0,0,0,.25)';g.beginPath();g.ellipse(x,y,32*z,10*z,0,0,7);g.fill();drawCrew(p,x,y,z*.92,{alpha:p.alive?1:.55});
    txt(p===me?'You':p.name,x,y-CREW.ch*z*.92-4*z,16*U,(me.imp&&p.imp)?'#ff3b3b':'#fff','center')}
  if(me.inVent){const [x,y]=w2s(me.x,me.y);txt('In the vent',x,y-40*z,18*U,'#ff6','center');}
  // vision darkness
  if(me.alive){const [x,y]=w2s(me.x,me.y);const r=vis*z;const gr=g.createRadialGradient(x,y,r*.55,x,y,r);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(1,'rgba(0,0,0,.86)');g.fillStyle=gr;g.fillRect(0,0,W,H)}
  if(lightsOut&&!me.imp){g.fillStyle='rgba(0,0,0,.15)';g.fillRect(0,0,W,H)}}
function drawHUD(){layoutButtons();
  // task bar
  const tb=IMG.b_taskbar;const bw=Math.min(W*.42,520*U),bh=bw*tb.height/tb.width;g.drawImage(tb,16*U,12*U,bw,bh);const fr=doneTasks()/Math.max(1,totalTasks());g.fillStyle='#43d14d';g.fillRect(16*U+bw*.012,12*U+bh*.13,(bw*.976)*fr,bh*.74);txt('TOTAL TASKS COMPLETED',16*U+bw*.03,12*U+bh*.72,14*U,'#fff');
  // task list
  const y0=12*U+bh+10*U;const lines=me.imp?['Sabotage and kill everyone.','Fake Tasks:',...me.tasks.map(t=>t.t.room+': '+t.t.name)]:me.tasks.map(t=>t.t.room+': '+t.t.name+(t.done?'':''));
  g.fillStyle='rgba(30,30,30,.55)';g.fillRect(16*U,y0,330*U,(lines.length+.6)*24*U);lines.forEach((l,i)=>{const t=me.imp?null:me.tasks[i];txt(l,26*U,y0+24*U*(i+1),15*U,me.imp?(i<2?'#ff4b4b':'#ddd'):(t&&t.done?'#3fdc49':'#fff'),'left',false)});
  if(lightsOut)txt('Fix Lights in Electrical!',26*U,y0+24*U*(lines.length+1.6),16*U,'#ff4b4b','left');
  // buttons
  const u=useTarget(),kt=killTarget(),bn=bodyNear(),vn=me.imp&&ventNear();
  for(const b of BTNS){let on=true;if(b.k==='use')on=!!u;if(b.k==='kill')on=!!kt;if(b.k==='report')on=!!bn&&me.alive;if(b.k==='vent')on=!!vn||me.inVent;if(b.k==='sabotage')on=sabCD<=0&&!lightsOut;
    g.globalAlpha=on?1:.4;const im=IMG[b.img];const s=b.r*2;g.drawImage(im,b.x-s/2,b.y-s/2*im.height/im.width,s,s*im.height/im.width);g.globalAlpha=1;
    if(b.k==='kill'&&me.killCD>0)txt(Math.ceil(me.killCD),b.x,b.y+14*U,40*U,'#fff','center');if(b.k==='sabotage'&&sabCD>0)txt(Math.ceil(sabCD),b.x,b.y+14*U,40*U,'#fff','center')}
  if(joy.id!==null){g.globalAlpha=.35;g.fillStyle='#fff';g.beginPath();g.arc(joy.ox,joy.oy,70*U,0,7);g.fill();g.globalAlpha=.7;g.beginPath();g.arc(joy.ox+joy.x*70*U,joy.oy+joy.y*70*U,32*U,0,7);g.fill();g.globalAlpha=1}
  else if(mobile){g.globalAlpha=.18;g.strokeStyle='#fff';g.lineWidth=3*U;g.beginPath();g.arc(150*U,H-150*U,70*U,0,7);g.stroke();g.globalAlpha=1}
  if(tmsgT>0)txt(tmsg,W/2,H*.2,30*U,'#fff','center');
  const room=roomAt(me.x,me.y);txt(room,W/2,H-24*U,22*U,'#fff','center')}
function drawMap(){g.fillStyle='rgba(0,0,0,.7)';g.fillRect(0,0,W,H);const im=IMG.skeld;const s=Math.min(W*.9/im.width,H*.85/im.height);const ox=(W-im.width*s)/2,oy=(H-im.height*s)/2;g.globalAlpha=.9;g.drawImage(im,ox,oy,im.width*s,im.height*s);g.globalAlpha=1;
  for(const r of MAP.rooms)txt(r.name,ox+r.c[0]*s,oy+r.c[1]*s,15*U,'#fff','center');
  for(const t of me.tasks)if(!t.done&&!t.fake){g.fillStyle='#ff0';g.beginPath();g.arc(ox+t.t.x*s,oy+t.t.y*s,6*U,0,7);g.fill()}
  drawCrew(me,ox+me.x*s,oy+me.y*s,.35);txt('Tap anywhere to close',W/2,H-20*U,18*U,'#ccc','center');if(taps.length)mapOpen=false}

// ===================== scenes: intro / meeting / eject / result / menu =====================
function drawIntro(dt){introT+=dt;g.fillStyle='#000';g.fillRect(0,0,W,H);
  if(introT<2.6){const k=Math.min(1,introT*2);const bg=IMG.shh_bg,s=H*.8/bg.height;g.globalAlpha=k;g.drawImage(bg,W/2-bg.width*s/2,H/2-bg.height*s/2,bg.width*s,bg.height*s);g.drawImage(IMG.shh_crew,W/2-IMG.shh_crew.width*s/2,H/2-IMG.shh_crew.height*s*.42,IMG.shh_crew.width*s,IMG.shh_crew.height*s);
    g.drawImage(IMG.shh_hand,W/2+IMG.shh_crew.width*s*.05,H/2-IMG.shh_hand.height*s*.1,IMG.shh_hand.width*s,IMG.shh_hand.height*s);const ts=Math.min(1,introT*1.5)*s;g.drawImage(IMG.shh_text,W/2-IMG.shh_text.width*ts/2,H*.12,IMG.shh_text.width*ts,IMG.shh_text.height*ts);g.globalAlpha=1;if(!drawIntro.r&&introT>1.6){drawIntro.r=1}return}
  if(!drawIntro.s){drawIntro.s=1;sfx('reveal',1)}const k=Math.min(1,(introT-2.6)*1.5);g.globalAlpha=k;const imp=me.imp;
  const gr=g.createRadialGradient(W/2,H*.75,10,W/2,H*.75,H*.7);gr.addColorStop(0,imp?'rgba(255,40,40,.5)':'rgba(80,200,255,.45)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,W,H);
  txt(imp?'Impostor':'Crewmate',W/2,H*.27,96*U,imp?'#ff1e1e':'#8ef4ff','center');
  txt(imp?'':`There are ${aliveImps().length} Impostors among us`,W/2,H*.37,26*U,'#fff','center');
  const team=imp?P.filter(p=>p.imp):P.slice(0,6);team.forEach((p,i)=>{const n=team.length;const x=W/2+(i-(n-1)/2)*110*U;drawCrew(p,x,H*.88,U*(p===me?1.35:1.05),{kind:'idle'});txt(p===me?'You':p.name,x,H*.93,16*U,'#fff','center')});g.globalAlpha=1;
  if(introT>6.4){scene='play';drawIntro.s=0;toast(me.imp?'Kill crewmates without getting caught':'Do your tasks. Find the Impostors.',3.2)}}
function drawMeeting(dt){updMeeting(dt);const M=meeting;if(!M)return;
  if(M.stage==='alert'){g.fillStyle='#000';g.fillRect(0,0,W,H);const bg=IMG.dis_bg,s=H*.85/bg.height;g.drawImage(bg,W/2-bg.width*s/2,H/2-bg.height*s/2,bg.width*s,bg.height*s);g.drawImage(IMG.dis_l,W/2-IMG.dis_l.width*s*1.05,H*.92-IMG.dis_l.height*s,IMG.dis_l.width*s,IMG.dis_l.height*s);g.drawImage(IMG.dis_r,W/2+IMG.dis_r.width*s*.05,H*.92-IMG.dis_r.height*s,IMG.dis_r.width*s,IMG.dis_r.height*s);
    const k=Math.min(1,M.t*3);const ts=s*(.6+.4*k);g.drawImage(IMG.dis_text,W/2-IMG.dis_text.width*ts/2,H*.08,IMG.dis_text.width*ts,IMG.dis_text.height*ts);txt(M.body?'DEAD BODY REPORTED':'EMERGENCY MEETING',W/2,H*.98,30*U,M.body?'#ff4040':'#ffdd30','center');return}
  if(M.stage==='results'){}
  // voting screen
  g.fillStyle='#1a1e2b';g.fillRect(0,0,W,H);const pw=Math.min(W*.66,1000*U),ph=H*.9,px=W*.02,py=H*.05;g.fillStyle='#b6c6d9';g.fillRect(px,py,pw,ph);g.strokeStyle='#000';g.lineWidth=6*U;g.strokeRect(px,py,pw,ph);
  txt('Who Is The Impostor?',px+pw/2,py+50*U,34*U,'#fff','center');voteRects=[];
  const cw=(pw-60*U)/2,chh=(ph-170*U)/5;P.forEach((p,i)=>{const cx=px+20*U+(i%2)*(cw+20*U),cy=py+80*U+Math.floor(i/2)*chh;const r={x:cx,y:cy,w:cw,h:chh-10*U,p};voteRects.push(r);
    g.fillStyle=p.alive?(M.sel===p.id?'#e8f7a0':'#e9eef4'):'#7d8592';g.fillRect(r.x,r.y,r.w,r.h);g.strokeStyle='#000';g.lineWidth=3*U;g.strokeRect(r.x,r.y,r.w,r.h);
    drawCrew(p,r.x+42*U,r.y+r.h*.95,U*.62,{kind:'idle'});txt(p===me?'You':p.name,r.x+84*U,r.y+r.h*.62,22*U,p.alive?'#fff':'#ccc');
    if(!p.alive){g.strokeStyle='#d00';g.lineWidth=6*U;g.beginPath();g.moveTo(r.x+20*U,r.y+10*U);g.lineTo(r.x+64*U,r.y+r.h-10*U);g.moveTo(r.x+64*U,r.y+10*U);g.lineTo(r.x+20*U,r.y+r.h-10*U);g.stroke()}
    if(M.caller===p)txt('called',r.x+r.w-12*U,r.y+22*U,13*U,'#ffd23f','right');
    if(M.votes[p.id]!==undefined&&M.stage==='vote')txt('VOTED',r.x+r.w-12*U,r.y+r.h-12*U,15*U,'#3b3','right');
    if(M.stage==='results'){let n=0;for(const k in M.votes)if(M.votes[k]===p.id){const vp=P[+k];drawCrew(vp,r.x+150*U+n*22*U,r.y+r.h*.92,U*.24,{kind:'idle'});n++}}});
  skipRect={x:px+20*U,y:py+ph-80*U,w:150*U,h:52*U};g.fillStyle=M.sel==='skip'?'#e8f7a0':'#e9eef4';g.fillRect(skipRect.x,skipRect.y,skipRect.w,skipRect.h);g.strokeRect(skipRect.x,skipRect.y,skipRect.w,skipRect.h);txt('SKIP VOTE',skipRect.x+skipRect.w/2,skipRect.y+35*U,18*U,'#fff','center');
  if(M.stage==='results'){let n=0;for(const k in M.votes)if(M.votes[k]==='skip'){drawCrew(P[+k],skipRect.x+skipRect.w+30*U+n*22*U,skipRect.y+48*U,U*.24,{kind:'idle'});n++}}
  confirmRect=null;if(M.stage==='vote'&&me.alive&&M.votes[me.id]===undefined&&M.sel!==null){confirmRect={x:px+pw-230*U,y:py+ph-80*U,w:200*U,h:52*U};g.fillStyle='#3fae4b';g.fillRect(confirmRect.x,confirmRect.y,confirmRect.w,confirmRect.h);g.strokeRect(confirmRect.x,confirmRect.y,confirmRect.w,confirmRect.h);txt('VOTE '+(M.sel==='skip'?'SKIP':P[M.sel].name.toUpperCase()),confirmRect.x+confirmRect.w/2,confirmRect.y+35*U,17*U,'#fff','center')}
  const left=M.stage==='discuss'?`Voting begins in: ${Math.ceil(M.discuss-M.t)}s`:M.stage==='vote'?`Voting ends in: ${Math.ceil(M.vote-M.t)}s`:'Proceeding...';txt(left,px+pw/2,py+ph-36*U,20*U,'#fff','center');
  if(M.stage==='discuss'&&me.alive)txt('Tap a player to vote when voting starts',px+pw/2,py+ph-100*U,15*U,'#334','center',false);
  // chat
  const cx=px+pw+16*U,cww=W-cx-16*U;g.fillStyle='#e8ecf2';g.fillRect(cx,py,cww,ph);g.strokeRect(cx,py,cww,ph);txt('Chat',cx+cww/2,py+34*U,24*U,'#fff','center');
  let y=py+60*U;const shown=CHAT.slice(-9);for(const c of shown){drawCrew({ci:c.ci,anim:0},cx+28*U,y+52*U,U*.42,{kind:'idle'});g.font=`700 ${15*U}px Arial`;g.fillStyle='#222';g.textAlign='left';g.fillText(c.name,cx+56*U,y+18*U);g.font=`${15*U}px Arial`;
    const words=c.t.split(' ');let line='',ly=y+38*U;for(const w of words){if(g.measureText(line+w).width>cww-70*U){g.fillText(line,cx+56*U,ly);line='';ly+=18*U}line+=w+' '}g.fillText(line,cx+56*U,ly);y=ly+22*U}}
function drawEject(dt){const E=eject;E.t+=dt;g.fillStyle='#000';g.fillRect(0,0,W,H);const st=IMG.stars;const s=H/st.height*.6;for(let k=-1;k<6;k++)for(let r=0;r<3;r++)g.drawImage(st,((k*st.width*s)-(E.t*60*U)%(st.width*s)),r*st.height*s,st.width*s,st.height*s);
  let line;if(!E.p)line=E.tie?'No one was ejected. (Tie)':'No one was ejected. (Skipped)';else line=`${E.p.name} was ${E.p.imp?'':'not '}An Impostor.`;
  if(E.p){const x=-150*U+(W+300*U)*Math.min(1,E.t/5),y=H*.48;g.save();g.translate(x,y);g.rotate(E.t*2.2);drawCrew(E.p,0,40*U,U*1.1,{kind:'idle'});g.restore()}
  const n=Math.floor(Math.min(line.length,E.t*14));txt(line.slice(0,n),W/2,H*.3,34*U,'#fff','center',false);if(E.t>2.8)txt(`${E.imps} Impostor${E.imps===1?'':'s'} remain${E.imps===1?'s':''}.`,W/2,H*.62,26*U,'#fff','center',false);
  if(E.t>6.5)endEject()}
function drawResult(dt){const R=result;R.t+=dt;const meWin=(R.win==='imp')===me.imp;g.fillStyle='#000';g.fillRect(0,0,W,H);
  const gr=g.createRadialGradient(W/2,H*.8,10,W/2,H*.8,H*.8);gr.addColorStop(0,R.win==='imp'?'rgba(255,30,30,.5)':'rgba(60,160,255,.5)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,W,H);
  txt(meWin?'Victory':'Defeat',W/2,H*.26,110*U,meWin?'#3f8cff':'#ff2020','center');txt(R.why,W/2,H*.36,24*U,'#ddd','center');
  const team=P.filter(p=>R.win==='imp'?p.imp:!p.imp);team.forEach((p,i)=>{const x=W/2+(i-(team.length-1)/2)*96*U;drawCrew(p,x,H*.82,U*.95,{kind:p.alive?'idle':'ghost'});txt(p===me?'You':p.name,x,H*.87,15*U,'#fff','center')});
  if(R.t>2){const pa=IMG.b_playagain,q=IMG.b_quit;const s=U*.9;const r1={x:W-pa.width*s-30*U,y:H-pa.height*s-20*U,w:pa.width*s,h:pa.height*s},r2={x:30*U,y:H-q.height*s-20*U,w:q.width*s,h:q.height*s};g.drawImage(pa,r1.x,r1.y,r1.w,r1.h);g.drawImage(q,r2.x,r2.y,r2.w,r2.h);
    if(tapIn(r1.x,r1.y,r1.w,r1.h)||pressed.Enter){newGame()}else if(tapIn(r2.x,r2.y,r2.w,r2.h)){scene='menu'}}}
let menuT=0;const floaters=Array.from({length:7},(_,i)=>({x:Math.random(),y:Math.random(),v:rnd(.02,.06),r:rnd(0,6),vr:rnd(-.6,.6),ci:i,s:rnd(.5,1)}));let menuPanel=null;
function drawMenu(dt){menuT+=dt;g.fillStyle='#000';g.fillRect(0,0,W,H);const st=IMG.stars,s=H/st.height*.7;for(let k=-1;k<8;k++)for(let r=0;r<4;r++)g.drawImage(st,k*st.width*s-(menuT*20*U)%(st.width*s),r*st.height*s,st.width*s,st.height*s);
  for(const f of floaters){f.x+=f.v*dt;if(f.x>1.1)f.x=-.1;f.r+=f.vr*dt;g.save();g.translate(f.x*W,f.y*H);g.rotate(f.r);drawCrew({ci:f.ci,anim:0},0,30*U,U*f.s,{kind:'idle'});g.restore()}
  const lg=IMG.logo,ls=Math.min(W*.6/lg.width,H*.22/lg.height);g.drawImage(lg,W/2-lg.width*ls/2,H*.1,lg.width*ls,lg.height*ls);
  const items=[['PLAY',()=>newGame()],['SETTINGS',()=>menuPanel='settings'],['CREDITS',()=>menuPanel='credits']];
  if(!menuPanel){items.forEach(([t,f],i)=>{const w=300*U,h=70*U,x=W/2-w/2,y=H*.48+i*(h+18*U);g.fillStyle='#1d2029';g.fillRect(x,y,w,h);g.strokeStyle='#fff';g.lineWidth=5*U;g.strokeRect(x,y,w,h);txt(t,W/2,y+h*.68,34*U,'#fff','center',false);if(tapIn(x,y,w,h)){sfx('chat',.6);f()}});if(pressed.Enter)newGame()}
  else{const w=Math.min(W*.7,820*U),h=H*.7,x=W/2-w/2,y=H*.24;g.fillStyle='#1d2029';g.fillRect(x,y,w,h);g.strokeStyle='#fff';g.lineWidth=4*U;g.strokeRect(x,y,w,h);
    if(menuPanel==='credits'){const L=['Copy of Among Us by Innersloth','Map, crewmates, buttons, tasks and screens: real game art','(github.com/AlvajoyAsante/among-us-assets)','Sounds: real Among Us sound effects (myinstants.com)','The Skeld built from the real minimap layout'];L.forEach((l,i)=>txt(l,W/2,y+60*U+i*44*U,20*U,'#fff','center',false))}
    else{txt('Volume: '+Math.round(SET.vol*100)+'%   (tap to change)',W/2,y+80*U,24*U,'#fff','center',false);txt('Graphics: '+(SET.quality<1?'Smooth':'Sharp')+'   (tap to change)',W/2,y+150*U,24*U,'#fff','center',false);
      if(tapIn(x,y+40*U,w,60*U)){SET.vol=SET.vol>=.95?0:Math.round((SET.vol+.25)*100)/100;if(master)master.gain.value=SET.vol;saveSet()}if(tapIn(x,y+110*U,w,60*U)){SET.quality=SET.quality<1?1:.6;saveSet();resize()}}
    txt('BACK',W/2,y+h-30*U,26*U,'#ff6','center');if(tapIn(x,y+h-70*U,w,70*U))menuPanel=null}}
function saveSet(){try{localStorage.setItem('au_set',JSON.stringify(SET))}catch(e){}}
function drawPause(){g.fillStyle='rgba(0,0,0,.75)';g.fillRect(0,0,W,H);const items=[['RESUME',()=>paused=false],['QUIT TO MENU',()=>{paused=false;scene='menu';setWalking(false)}]];items.forEach(([t,f],i)=>{const w=360*U,h=70*U,x=W/2-w/2,y=H*.36+i*(h+20*U);g.fillStyle='#1d2029';g.fillRect(x,y,w,h);g.strokeStyle='#fff';g.lineWidth=5*U;g.strokeRect(x,y,w,h);txt(t,W/2,y+h*.68,30*U,'#fff','center',false);if(tapIn(x,y,w,h))f()})}
function drawKillFlash(dt){killFlash.t+=dt;const k=killFlash;g.fillStyle='rgba(120,0,0,.85)';g.fillRect(0,H*.25,W,H*.5);drawCrew({ci:k.k,anim:0},W/2-120*U,H*.68,U*1.4,{kind:'idle'});drawCrew({ci:k.v,anim:0},W/2+120*U,H*.68,U*1.4,{kind:'dead',face:-1});txt('You were killed',W/2,H*.33,30*U,'#fff','center');if(k.t>2)killFlash=null}

// ===================== main loop =====================
let last=performance.now();
function update(dt){gameT+=dt;if(tmsgT>0)tmsgT-=dt;if(shake>0)shake-=dt;sabCD=Math.max(0,sabCD-dt);
  if(scene==='play'&&!paused){layoutButtons();
    for(const t of taps){const b=hitButton(t);if(b&&!overlay&&!mapOpen)pressButton(b.k)}
    if(pressed.KeyE||pressed.Space)pressButton('use');if(pressed.KeyR)pressButton('report');if(pressed.KeyQ)pressButton('kill');if(pressed.KeyV)pressButton('vent');if(pressed.KeyM||pressed.Tab)pressButton('map');if(pressed.KeyF)pressButton('sabotage');if(pressed.Escape)paused=true;
    if(!overlay&&!mapOpen&&!me.inVent&&!killFlash){let ix=(K.KeyD||K.ArrowRight?1:0)-(K.KeyA||K.ArrowLeft?1:0)+joy.x,iy=(K.KeyS||K.ArrowDown?1:0)-(K.KeyW||K.ArrowUp?1:0)+joy.y;const m=Math.hypot(ix,iy);if(m>1){ix/=m;iy/=m}
      const sp=(me.alive?310:360)*dt;const nx=me.x+ix*sp,ny=me.y+iy*sp;const free=!me.alive;if(free||canStand(nx,me.y))me.x=nx;if(free||canStand(me.x,ny))me.y=ny;me.moving=m>.1;if(me.moving){me.anim+=dt;if(Math.abs(ix)>.1)me.face=ix<0?-1:1}setWalking(me.moving&&me.alive)}
    else{me.moving=false;setWalking(false)}
    me.killCD=Math.max(0,me.killCD-dt);if(me.inVent){const net=VENTS.filter(v=>v.net===me.inVent.net&&v!==me.inVent);for(const t of taps){let i=0;for(const v of net){const bx=W/2+(i-(net.length-1)/2)*200*U,by=H*.25;if(Math.hypot(t.x-bx,t.y-by)<60*U){me.inVent=v;me.x=v.x;me.y=v.y;sfx('vent',.4,1.3)}i++}}}
    for(const p of P)botTick(p,dt);for(const p of P)if(p.bot)p.anim+=0;
    if(lightsOut&&!aliveCrew().length){}checkWin()}
  cam.x+=(me?me.x-cam.x:0)*Math.min(1,dt*10);cam.y+=(me?me.y-cam.y:0)*Math.min(1,dt*10)}
function frame(now){const dt=Math.min(.05,(now-last)/1000);last=now;step(dt);requestAnimationFrame(frame)}
function step(dt){g.setTransform(1,0,0,1,0,0);
  if(scene==='load'){g.fillStyle='#000';g.fillRect(0,0,W,H);txt('Loading...',W/2,H/2,30*U,'#fff','center')}
  else if(scene==='menu')drawMenu(dt);
  else if(scene==='intro')drawIntro(dt);
  else if(scene==='play'){update(dt);if(shake>0)g.translate(rnd(-8,8)*U,rnd(-8,8)*U);drawWorld();g.setTransform(1,0,0,1,0,0);if(meeting){scene='meeting'}else{drawHUD();if(me.inVent){const net=VENTS.filter(v=>v.net===me.inVent.net&&v!==me.inVent);net.forEach((v,i)=>{const bx=W/2+(i-(net.length-1)/2)*200*U,by=H*.25;g.fillStyle='rgba(0,0,0,.6)';g.beginPath();g.arc(bx,by,60*U,0,7);g.fill();txt(v.room,bx,by+8*U,18*U,'#ff6','center')})}
    if(overlay)drawTask(dt);if(mapOpen)drawMap();if(killFlash)drawKillFlash(dt);if(paused)drawPause()}}
  if(scene==='meeting'){if(!meeting&&scene==='meeting'){}else drawMeeting(dt)}
  if(scene==='eject')drawEject(dt);if(scene==='result')drawResult(dt);
  taps=[];pressed={};if(drag&&drag.up)drag=null}
loadAll().then(()=>{setupSpots();scene='menu'}).catch(e=>{scene='load';console.error(e)});requestAnimationFrame(frame);
window.__au={get scene(){return scene},get P(){return P},get me(){return me},get meeting(){return meeting},TASKS:()=>TASKS,VENTS:()=>VENTS,newGame,step,pressButton,openTask,get overlay(){return overlay},set noLoop(v){},tick(sec){for(let i=0;i<Math.round(sec/.033);i++)step(.033)},tapAt(x,y){taps.push({x,y})},finishTask:()=>{if(overlay)finishTask()},get bodies(){return bodies},get result(){return result}};
