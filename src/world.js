'use strict';
/* ===== Dig site: generation, physics, digging, rendering ===== */
const TS=32, WW=360, WH=96, BASE=14, CAMP=40;
const T_AIR=0,T_DUG=1,T_SOIL=2,T_ROCK=3,T_BRICK=4,T_BED=5;
const TOOLS=['pick','shovel','trowel','brush'];
const TOOLNAME={pick:'Pickaxe',shovel:'Shovel',trowel:'Trowel',brush:'Brush'};
const REACH=2.7;
/* Camp props. x = centre (world px), w = draw width. `foot` = source-image row of the SHALLOWEST ground-contact foot
   (the art is drawn in perspective, so legs/wheels/posts end at different heights); `deep` = deepest opaque row.
   The shallowest foot is planted PROP_SINK world px below the ground line and the ground tiles are drawn OVER the prop,
   so every foot is buried and nothing can hover. `rot`/`pivot` tilt a prop (barrow) so legs and wheel meet the same ground. */
const PROP_SINK=6, NEAR_R=3;
const CAMP_PROPS=[
  {n:'barrels',x:3.2*TS,w:64,foot:216,deep:226},{n:'lamppost',x:5.3*TS,w:40,foot:279,deep:280},
  {n:'museum',x:11*TS,w:320,foot:253,deep:274},{n:'sign',x:17.6*TS,w:100,foot:245,deep:256},
  {n:'crates',x:21*TS,w:96,foot:236,deep:245},{n:'sieve',x:24.6*TS,w:90,foot:212,deep:249},
  {n:'supply',x:29*TS,w:150,foot:210,deep:238},{n:'barrow',x:33.2*TS,w:78,foot:212,deep:212,pivot:[260,212],rot:-11.3},
  {n:'tripod',x:35.6*TS,w:46,foot:279,deep:315}
];
const Dig={
  on:false,paused:false,L:null,li:0,st:null,hero:null,
  tiles:null,strat:null,surf:null,hint:null,
  p:{x:0,y:0,vx:0,vy:0,face:1,ground:false,climb:false,walk:0,blink:0,swing:0},
  cam:{x:0,y:0,z:1.6,shake:0},
  keys:{},mouse:{x:0,y:0,wx:0,wy:0,down:false,in:false},
  tool:'shovel',dig:{tx:-1,ty:-1,prog:0,snd:0,msgT:0},
  parts:[],wx:[],tex:null,mmDirty:true,hudT:0,saveT:0,
  /* ---------- level setup ---------- */
  load(li,st,hero){
    this.li=li;this.L=LEVELS[li];this.st=st;this.hero=hero;
    this.gen(st.seed);
    if(st.tiles)this.tiles=rleDec(st.tiles,WW*WH);
    else this.placeAll();
    this.rebuildHints();this.makeTextures();this.makeSilhouettes();
    const p=this.p;
    if(st.px){p.x=st.px;p.y=st.py}else{p.x=20*TS;p.y=this.groundY(p.x)}
    p.vx=p.vy=0;p.climb=false;
    // safety: if stuck inside solid, move to surface
    if(this.boxHit(p.x,p.y))this.toSurface();
    this.cam.x=p.x;this.cam.y=p.y-TS;this.parts=[];this.wx=[];p.cheer=0;p.land=0;this.mmDirty=true;this.near={on:false,d:99,pulse:0};
    this.tool='shovel';
  },
  newLevelState(li){
    const seed=(Math.random()*2**31)|0;
    return{seed,tiles:null,arts:[],time:0,score:0,lastFind:0,stats:{finds:0,correct:0,wrong:0,mishaps:0},lamps:[],kaiUsed:false,priya:3,px:0,py:0,done:false};
  },
  idx:(x,y)=>y*WW+x,
  gen(seed){
    const r=mulberry32(seed),S=seed%9973;
    const t=this.tiles=new Uint8Array(WW*WH),st=this.strat=new Uint8Array(WW*WH),sf=this.surf=new Int16Array(WW);
    for(let x=0;x<WW;x++){
      let h=BASE+Math.round(noise1(x/38,S)*3.2+noise1(x/9,S+1)*1.1);
      if(x<CAMP)h=BASE;                  // keep the whole camp pad perfectly flat
      else{const k=clamp((x-CAMP)/8,0,1);h=Math.round(lerp(BASE,h,k))}
      sf[x]=clamp(h,BASE-4,BASE+4);
      if(x>0)sf[x]=clamp(sf[x],sf[x-1]-1,sf[x-1]+1);
    }
    const bands=[4,13,28,48];
    for(let x=0;x<WW;x++)for(let y=0;y<WH;y++){
      const i=y*WW+x;
      if(y<sf[x]){t[i]=T_AIR;continue}
      const d=y-sf[x];let s=0;
      for(let k=0;k<4;k++)if(d>=bands[k]+noise1(x/14+k*31,S+5)*2.6)s=k+1;
      st[i]=s;t[i]=T_SOIL;
      if(y>=WH-2||x<=1||x>=WW-2)t[i]=T_BED;
      else if(y>=WH-4&&hash2(x,y,S)<.5)t[i]=T_BED;
    }
    const setIf=(x,y,v,only)=>{if(x<2||x>=WW-2||y<0||y>=WH-2)return;const i=y*WW+x;if(only!==undefined&&t[i]!==only)return;t[i]=v};
    // rock clusters (more at depth)
    for(let n=0;n<190;n++){
      const cx=2+Math.floor(r()*(WW-4)),dep=Math.floor(Math.pow(r(),.8)*(WH-sf[cx]-6))+3,cy=sf[cx]+dep;
      if(cx<CAMP&&dep<6)continue;
      const rx=.8+r()*2.4,ry=.7+r()*1.6;
      for(let y=Math.floor(cy-ry-1);y<=cy+ry+1;y++)for(let x=Math.floor(cx-rx-1);x<=cx+rx+1;x++){
        const dx=(x-cx)/rx,dy=(y-cy)/ry;if(dx*dx+dy*dy<=1+(hash2(x,y,S+9)-.5)*.6)setIf(x,y,T_ROCK,T_SOIL)}
    }
    // long rock seams with gaps
    for(let n=0;n<10;n++){
      const x0=CAMP+Math.floor(r()*(WW-CAMP-40)),len=12+Math.floor(r()*30),y0=sf[x0]+10+Math.floor(r()*50);
      for(let k=0;k<len;k++){if(r()<.12)continue;const y=y0+Math.round(noise1(k/6,S+n)*1.5);setIf(x0+k,y,T_ROCK,T_SOIL)}
    }
    // buried mud-brick ruins
    for(let n=0;n<28;n++){
      const w=6+Math.floor(r()*12),h=4+Math.floor(r()*5),x0=CAMP-10+Math.floor(r()*(WW-CAMP-w)),y0=sf[x0]+5+Math.floor(r()*42);
      const door=Math.floor(r()*(w-2))+1;
      for(let x=x0;x<x0+w;x++)for(let y=y0;y<y0+h;y++){
        const edge=x===x0||x===x0+w-1||y===y0||y===y0+h-1;
        if(!edge)continue;
        if(y===y0+h-1||y===y0){if(x===x0+door||x===x0+door+1){if(y===y0)continue}}
        if(hash2(x,y,S+13)<.12)continue;// crumbled bricks
        setIf(x,y,T_BRICK);
      }
    }
    // natural caverns
    for(let n=0;n<16;n++){
      const cx=CAMP+8+Math.floor(r()*(WW-CAMP-16)),cy=sf[cx]+18+Math.floor(r()*(WH-sf[cx]-26)),rx=2+r()*5,ry=1.2+r()*1.6;
      for(let y=Math.floor(cy-ry-1);y<=cy+ry+1;y++)for(let x=Math.floor(cx-rx-1);x<=cx+rx+1;x++){
        const dx=(x-cx)/rx,dy=(y-cy)/ry;if(dx*dx+dy*dy<=1){const i=y*WW+x;if(x>1&&x<WW-2&&y<WH-3&&t[i]!==T_BED)t[i]=T_DUG}}
    }
    this.R=r;
  },
  solidT:v=>v>=2,
  tileAt(x,y){if(x<0||x>=WW)return T_BED;if(y<0)return T_AIR;if(y>=WH)return T_BED;return this.tiles[y*WW+x]},
  solidAt(x,y){return this.tileAt(x,y)>=2},
  /* pixel Y of the first solid under (px, fromY). fromY omitted = from the sky (surface / camp props). */
  groundY(px,fromY){const x=clamp(Math.floor(px/TS),0,WW-1);let y=fromY==null?0:Math.max(0,Math.floor(fromY/TS));while(y<WH&&this.tileAt(x,y)<2)y++;return y*TS},
  /* highest (largest Y) ground under a horizontal footprint, so a prop never hangs over a dip */
  footY(cx,w){let y=this.groundY(cx-w/2);for(let i=1;i<=8;i++)y=Math.max(y,this.groundY(cx-w/2+w*i/8));return y},
  campPad(tx,ty){return tx>=0&&tx<CAMP&&ty>=0&&ty<this.surf[tx]+3},
  /* where a prop sits: shallowest foot at groundY+PROP_SINK; everything below the ground line is covered by the tiles */
  propLayout(p){const im=PIC['prop_'+p.n],sc=p.w/(im&&im.width||p.w),h=(im&&im.height||p.w)*sc,gy=this.footY(p.x,p.w),contact=gy+PROP_SINK;
    return{sc,h,gy,contact,top:contact-(p.foot+1)*sc,bury:PROP_SINK+(p.deep-p.foot)*sc}},
  campFootings(){return CAMP_PROPS.map(p=>{const L=this.propLayout(p),pts=[];for(let i=0;i<=8;i++)pts.push(this.groundY(p.x-p.w/2+p.w*i/8));
    return{n:p.n,x:p.x,w:p.w,sink:PROP_SINK,groundY:L.gy,footY:L.contact,bury:L.bury,h:L.h,minG:Math.min(...pts),maxG:Math.max(...pts)}})},
  /* ground shadow under the player: always at the floor beneath the feet, never on the sprite */
  shadow(){const p=this.p,gy=this.groundY(p.x,p.y),rise=Math.max(0,gy-p.y),k=clamp(1-rise/(5.5*TS),0,1);const a=.30*k,rx=13*(.42+.58*k),ry=3.4*(.4+.6*k);return{x:p.x,y:gy,rise,k,a,rx,ry}},
  near:{on:false,d:99,pulse:0,entered:false},
  nearDist(){if(!this.st||!this.st.arts)return 99;const p=this.p,spots=[[Math.floor(p.x/TS),Math.floor((p.y-this.PH/2)/TS)]];
    if(this.mouse.in){const tx=Math.floor(this.mouse.wx/TS),ty=Math.floor(this.mouse.wy/TS);spots.push([tx,ty])}
    let best=99;for(const a of this.st.arts){if(a.s!=='b'&&a.s!=='e')continue;for(const[x,y]of spots){const d=Math.max(Math.abs(a.x-x),Math.abs(a.y-y));if(d<best)best=d}}return best},
  updateNear(dt){const d=this.nearDist(),on=d<=NEAR_R,was=this.near.on;
    this.near.d=d;this.near.on=on;
    if(on&&!was){this.near.pulse=0;SFX.sfx('nearEnter')}
    if(on){const iv=.48+.32*clamp((d-1)/2,0,1);this.near.pulse=(this.near.pulse||0)+dt;if(this.near.pulse>=iv){this.near.pulse-=iv;const inten=clamp(1-(d-1)/3,.35,1);SFX.sfx('nearPulse',inten)}}
    else this.near.pulse=0;
    if(UI.syncNear)UI.syncNear()},

  open4(x,y){return!this.solidAt(x-1,y)||!this.solidAt(x+1,y)||!this.solidAt(x,y-1)||!this.solidAt(x,y+1)},
  closed8(x,y){for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const v=this.tileAt(x+dx,y+dy);if(v<2)return false}return true},
  okSpot(x,y,minD,avoid){
    if(x<6||x>=WW-6||y>=WH-4)return false;
    if(y<this.surf[x]+3)return false;
    if(this.tiles[y*WW+x]!==T_SOIL||!this.closed8(x,y))return false;
    if(x<CAMP&&y<this.surf[x]+8)return false;
    for(const a of this.st.arts){if(a.s!=='b'&&a.s!=='e')continue;if(Math.hypot(a.x-x,a.y-y)<minD)return false}
    if(avoid)for(const v of avoid)if(Math.hypot(v[0]-x,v[1]-y)<v[2])return false;
    return true;
  },
  placeAll(){
    const st=this.st,r=this.R;st.arts=[];
    const order=shuffle([...Array(30).keys()],r);
    // 10 columns x 3 depth bands so finds are spread across the whole site
    let k=0;
    for(let band=0;band<3;band++)for(let col=0;col<10;col++){
      const i=order[k++];const a={i,s:'b',x:0,y:0,first:false,ft:0};
      let placed=false;
      for(let tries=0;tries<600&&!placed;tries++){
        const x=Math.floor(8+(col+r())*(WW-16)/10);
        const top=this.surf[x]+4,span=WH-6-top;
        const y=Math.floor(top+(band+r())*span/3);
        if(this.okSpot(x,y,9)){a.x=x;a.y=y;placed=true}
      }
      if(!placed){const s=this.randomSpot([],4);a.x=s[0];a.y=s[1]}
      st.arts.push(a);
    }
  },
  randomSpot(avoid,minD=7){
    for(let n=0;n<4000;n++){
      const x=6+Math.floor(Math.random()*(WW-12)),y=this.surf[x]+3+Math.floor(Math.random()*(WH-this.surf[x]-7));
      if(this.okSpot(x,y,n<2500?minD:3,n<3000?avoid:null))return[x,y];
    }
    // fallback: force a spot deep down
    for(let n=0;n<20000;n++){const x=6+Math.floor(Math.random()*(WW-12)),y=WH-5;if(this.tiles[y*WW+x]>=2&&this.tiles[y*WW+x]!==T_BED){this.tiles[y*WW+x]=T_SOIL;return[x,y]}}
    return[WW>>1,WH-5];
  },
  rehide(a){
    const ptx=Math.floor(this.p.x/TS),pty=Math.floor((this.p.y-20)/TS);
    const old=[a.x,a.y];a.s='x';// temporarily excluded from spacing checks
    const s=this.randomSpot([[ptx,pty,26],[old[0],old[1],20]],7);
    a.x=s[0];a.y=s[1];a.s='b';this.tiles[a.y*WW+a.x]=T_SOIL;
    this.rebuildHints();this.mmDirty=true;
  },
  rebuildHints(){
    const h=this.hint=new Uint8Array(WW*WH),R=this.hero.perk==='sense'?2:1;
    for(const a of this.st.arts){if(a.s!=='b'&&a.s!=='e')continue;
      for(let dy=-R;dy<=R;dy++)for(let dx=-R;dx<=R;dx++){const x=a.x+dx,y=a.y+dy;if(x<0||y<0||x>=WW||y>=WH)continue;
        const v=1;const i=y*WW+x;if(v>h[i])h[i]=v}}
  },
  artAt(x,y){for(const a of this.st.arts)if((a.s==='b'||a.s==='e')&&a.x===x&&a.y===y)return a;return null},
  toSurface(){const x=clamp(Math.floor(this.p.x/TS),2,WW-3);let y=0;while(y<WH-1&&!this.solidAt(x,y))y++;this.p.x=x*TS+TS/2;this.p.y=y*TS;this.p.vy=0},
  /* ---------- player physics ---------- */
  PW:9,PH:46,
  boxHit(x,y){const x0=Math.floor((x-this.PW)/TS),x1=Math.floor((x+this.PW-.01)/TS),y0=Math.floor((y-this.PH)/TS),y1=Math.floor((y-.01)/TS);
    for(let ty=y0;ty<=y1;ty++)for(let tx=x0;tx<=x1;tx++)if(this.solidAt(tx,ty))return true;return false},
  canClimb(){const p=this.p,x0=Math.floor((p.x-this.PW)/TS),x1=Math.floor((p.x+this.PW-.01)/TS),y0=Math.floor((p.y-this.PH)/TS),y1=Math.floor((p.y+10)/TS);
    for(let ty=y0;ty<=y1;ty++)for(let tx=x0;tx<=x1;tx++)if(this.tileAt(tx,ty)===T_DUG)return true;return false},
  updatePlayer(dt){
    const p=this.p,k=this.keys,spdMul=this.hero.perk==='speed'?1.2:1;
    const L=k.ArrowLeft||k.KeyA,R=k.ArrowRight||k.KeyD,U=k.ArrowUp||k.KeyW,D=k.ArrowDown||k.KeyS,J=k.Space;
    const want=(R?1:0)-(L?1:0);
    p.vx=lerp(p.vx,want*200*spdMul,Math.min(1,dt*14));
    if(want)p.face=want;
    const cc=this.canClimb();
    if(cc&&U&&!p.ground)p.climb=true;
    if(cc&&U&&p.ground&&this.boxHit(p.x,p.y-4)===false&&this.canClimbAbove())p.climb=true;
    if(!cc)p.climb=false;
    if(p.ground&&!U)p.climb=false;
    if(p.climb){p.vy=U?-160*spdMul:D?190*spdMul:0;if(J&&!this.jumpHeld){p.climb=false;p.vy=-330}}
    else{p.vy+=1700*dt;if(p.vy>900)p.vy=900;if((J||(U&&!cc))&&p.ground&&!this.jumpHeld){p.vy=-470;SFX.sfx('jump')}}
    this.jumpHeld=J||(U&&!cc&&!p.climb);
    // move X with auto-step
    let nx=p.x+p.vx*dt;
    if(this.boxHit(nx,p.y)){
      if((p.ground||p.climb)&&!this.boxHit(nx,p.y-TS-1)&&!this.boxHit(p.x,p.y-TS-1)){p.y-=TS+0.5;p.stepT=.12}
      else{nx=p.vx>0?Math.floor((p.x+this.PW+p.vx*dt)/TS)*TS-this.PW-.01:Math.floor((p.x-this.PW+p.vx*dt)/TS+1)*TS+this.PW+.01;if(this.boxHit(nx,p.y))nx=p.x;p.vx=0}
    }
    p.x=clamp(nx,2*TS+this.PW,(WW-2)*TS-this.PW);
    // move Y
    let ny=p.y+p.vy*dt;const wasG=p.ground;p.ground=false;
    if(this.boxHit(p.x,ny)){
      if(p.vy>0){ny=Math.floor(ny/TS)*TS;if(this.boxHit(p.x,ny))ny=p.y;p.ground=true;if(!wasG&&p.vy>250){p.land=.18;if(p.vy>420){SFX.sfx('thud');this.dust(p.x,p.y,8)}}}
      else{ny=Math.floor((ny-this.PH)/TS+1)*TS+this.PH+.01;if(this.boxHit(p.x,ny))ny=p.y}
      p.vy=0;
    }else if(p.vy>=0&&this.boxHit(p.x,ny+1))p.ground=true;
    p.y=ny;
    if(p.ground&&Math.abs(p.vx)>20){p.walk+=dt*Math.abs(p.vx)/22;if((p.stepS=(p.stepS||0)+dt)>.32){p.stepS=0;SFX.sfx('step')}}
    else if(p.climb&&p.vy){p.walk+=dt*8}
    else p.walk*=.8;
  },
  canClimbAbove(){return true},
  /* ---------- digging ---------- */
  mul(tool){const h=this.hero.perk;if((tool==='pick'||tool==='shovel')&&h==='shovel')return .8;if(tool==='trowel'&&h==='trowel')return .75;if(tool==='brush'&&h==='brush')return .75;return 1},
  digTime(tool,t){
    const T={pick:{2:.32,3:.95,4:.6},shovel:{2:.4,3:Infinity,4:1.0},trowel:{2:1.0,3:Infinity,4:1.6},brush:{2:4.5,3:Infinity,4:Infinity}};
    return T[tool][t]*this.mul(tool)*(t===4&&this.hero.perk==='brick'?.6:1);
  },
  target(){
    const m=this.mouse;if(!m.in)return null;
    const tx=Math.floor(m.wx/TS),ty=Math.floor(m.wy/TS);
    const t=this.tileAt(tx,ty);
    const p=this.p,cx=p.x,cy=p.y-this.PH/2;
    const d=Math.hypot(tx*TS+TS/2-cx,ty*TS+TS/2-cy)/TS;
    const pad=this.campPad(tx,ty);
    const ok=t>=2&&t!==T_BED&&!pad&&tx>1&&tx<WW-2&&d<=REACH&&this.open4(tx,ty);
    return{tx,ty,t,ok,d,pad};
  },
  msg(s,cls,force){const now=performance.now();if(!force&&now-this.dig.msgT<2600&&this.dig.lastMsg===s)return;this.dig.msgT=now;this.dig.lastMsg=s;UI.toast(s,cls)},
  updateDig(dt){
    const dg=this.dig,m=this.mouse;
    if(!m.down){dg.prog=0;dg.tx=-1;this.p.swing=0;return}
    const tg=this.target();
    if(!tg||!tg.ok){dg.prog=0;this.p.swing=0;if(tg&&tg.pad)this.msg('Careful — that is the camp. Walk past the equipment and start your trench there.');else if(tg&&tg.t===T_BED)this.msg('Bedrock — nothing older than this down here!');else if(tg&&tg.t>=2&&tg.d>REACH)this.msg('Too far away — move closer to dig there.');else if(tg&&tg.t>=2&&!this.open4(tg.tx,tg.ty))this.msg('Dig from an open face — excavate layer by layer.');return}
    if(tg.tx!==dg.tx||tg.ty!==dg.ty){dg.tx=tg.tx;dg.ty=tg.ty;dg.prog=0;dg.snd=0}
    const tool=this.tool,art=this.artAt(tg.tx,tg.ty),p=this.p;
    p.face=tg.tx*TS+TS/2>p.x?1:-1;p.swing+=dt;
    const sndInt={pick:.3,shovel:.36,trowel:.24,brush:.32}[tool];
    dg.snd-=dt;
    const strike=()=>{if(dg.snd<=0){dg.snd=sndInt;SFX.sfx(tool==='pick'&&tg.t===T_ROCK?'clunk':tool);this.impact(tg.tx,tg.ty,tool,tg.t);
      if(Math.random()<.3&&this.st.arts.some(a=>a.s==='b'&&Math.max(Math.abs(a.x-tg.tx),Math.abs(a.y-tg.ty))===1))setTimeout(()=>SFX.sfx('hint'),120)}};
    if(art){
      if(tool==='pick'||tool==='shovel'){strike();dg.prog+=dt/0.5;if(dg.prog>=.35){dg.prog=0;this.mishap(art,tool)}return}
      if(tool==='trowel'){
        if(art.s==='b'){strike();dg.prog+=dt/(1.7*this.mul('trowel'));if(dg.prog>=1){dg.prog=0;this.expose(art)}}
        else this.msg('It is exposed! Switch to the Brush (4) and gently sweep it free.');
        return}
      if(tool==='brush'){
        if(art.s==='e'){strike();dg.prog+=dt/(2.6*this.mul('brush'));if(dg.prog>=1){dg.prog=0;this.collect(art)}}
        else{this.msg('The brush hits something hard under packed soil… loosen it with the Trowel (3) first.');}
        return}
    }
    const time=this.digTime(tool,tg.t);
    if(!isFinite(time)){
      if(tg.t===T_ROCK)this.msg(tool==='shovel'?'Too hard for a shovel — switch to the Pickaxe (1) for rock.':'Rock! Only the Pickaxe (1) can break it.');
      else this.msg('Mud-brick needs a firmer tool — try the Trowel, Shovel or Pickaxe.');
      dg.prog=0;return}
    strike();
    dg.prog+=dt/time;
    if(dg.prog>=1){
      dg.prog=0;
      const t=tg.t;this.breakTile(tg.tx,tg.ty);
      if(tool==='pick'){// heavy vibration cracks anything fragile right next to the strike
        for(const a of this.st.arts){if((a.s==='b'||a.s==='e')&&Math.max(Math.abs(a.x-tg.tx),Math.abs(a.y-tg.ty))<=1){this.mishap(a,'pick');break}}}
    }
  },
  breakTile(tx,ty){
    const i=ty*WW+tx,t=this.tiles[i];
    this.tiles[i]=T_DUG;this.mmDirty=true;
    SFX.sfx(t===T_ROCK?'rockbreak':'crumble');
    const col=t===T_ROCK?this.rockCol(this.strat[i]):t===T_BRICK?this.L.brick:this.L.soil[this.strat[i]][0];
    for(let n=0;n<14;n++)this.parts.push({x:tx*TS+Math.random()*TS,y:ty*TS+Math.random()*TS,vx:(Math.random()-.5)*160,vy:-Math.random()*200,g:900,life:.9+Math.random()*.6,t:0,s:2+Math.random()*4,c:shade(col,(Math.random()-.5)*.4),k:'chunk'});
    this.dust(tx*TS+TS/2,ty*TS+TS/2,5);
    this.cam.shake=Math.max(this.cam.shake,t===T_ROCK?3:1.2);
  },
  chips(tx,ty,n){const i=ty*WW+tx,t=this.tiles[i];const col=t===T_ROCK?this.rockCol(this.strat[i]):t===T_BRICK?this.L.brick:this.L.soil[this.strat[i]][0];
    for(let k=0;k<n;k++)this.parts.push({x:tx*TS+TS/2+(Math.random()-.5)*TS,y:ty*TS+TS/2+(Math.random()-.5)*TS,vx:(Math.random()-.5)*120,vy:-Math.random()*120,g:700,life:.5+Math.random()*.4,t:0,s:1.5+Math.random()*2.5,c:shade(col,(Math.random()-.5)*.5),k:'chunk'})},
  impact(tx,ty,tool,t){
    const p=this.p,cx=tx*TS+TS/2,cy=ty*TS+TS/2,dir=p.face;
    if(tool==='pick'){this.chips(tx,ty,8);this.cam.shake=Math.max(this.cam.shake,t===T_ROCK?4:2.2);
      if(t===T_ROCK||t===T_BRICK)for(let k=0;k<6;k++){const a=Math.random()*6.28,v=120+Math.random()*200;this.parts.push({x:cx-dir*12,y:cy,vx:Math.cos(a)*v,vy:Math.sin(a)*v-80,g:600,life:.25+Math.random()*.2,t:0,s:1.6,c:'#fff3c0',k:'spark'})}
      this.parts.push({x:cx-dir*10,y:cy,vx:0,vy:0,g:0,life:.1,t:0,s:7,c:'#fff6dc',k:'flash'})}
    else if(tool==='shovel'){this.cam.shake=Math.max(this.cam.shake,1.4);const i=ty*WW+tx,col=t===T_BRICK?this.L.brick:this.L.soil[this.strat[i]][0];
      for(let k=0;k<9;k++)this.parts.push({x:cx+(Math.random()-.5)*16,y:cy+(Math.random()-.5)*10,vx:-dir*(60+Math.random()*140),vy:-120-Math.random()*200,g:950,life:1+Math.random()*.5,t:0,s:2.5+Math.random()*3.5,c:shade(col,(Math.random()-.5)*.35),k:'chunk'});this.dust(cx,cy,2)}
    else if(tool==='trowel'){this.chips(tx,ty,3);this.dust(cx,cy,1)}
    else{this.dust(cx-dir*6,cy,3);this.chips(tx,ty,1)}
  },
  dust(x,y,n){for(let k=0;k<n;k++)this.parts.push({x:x+(Math.random()-.5)*20,y:y+(Math.random()-.5)*10,vx:(Math.random()-.5)*40,vy:-10-Math.random()*25,g:-5,life:1.2+Math.random(),t:0,s:6+Math.random()*10,c:this.L.dust,k:'dust'})},
  sparkle(x,y,n,c='#ffe28a'){for(let k=0;k<n;k++){const a=Math.random()*Math.PI*2,v=40+Math.random()*180;this.parts.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-60,g:120,life:.7+Math.random()*.8,t:0,s:2+Math.random()*3,c,k:'spark'})}},
  mishap(a,tool){
    const st=this.st;
    if(this.hero.perk==='stamina'&&!st.kaiUsed){st.kaiUsed=true;this.mouse.down=false;this.dig.prog=0;SFX.sfx('deny');
      UI.toast("Kai's calm instincts stop the swing just in time! Something fragile is right here — switch to the Trowel (3).",'good');return}
    SFX.sfx('crack');this.cam.shake=10;this.mouse.down=false;
    const x=a.x*TS+TS/2,y=a.y*TS+TS/2;
    for(let n=0;n<26;n++)this.parts.push({x,y,vx:(Math.random()-.5)*300,vy:-Math.random()*300,g:900,life:1+Math.random(),t:0,s:2+Math.random()*3,c:['#f3e6c8','#c4572e','#e9c36a'][n%3],k:'chunk'});
    this.dust(x,y,10);
    st.stats.mishaps++;st.score=Math.max(0,st.score-150);
    this.rehide(a);
    UI.toast(`CRACK! The ${TOOLNAME[tool].toLowerCase()} hit something fragile. It slipped into loose earth and is now buried somewhere else in the site. (−150)`,'bad');
    setTimeout(()=>SFX.sfx('bury'),500);
    Game.autosave();
  },
  expose(a){a.s='e';SFX.sfx('expose');this.sparkle(a.x*TS+TS/2,a.y*TS+TS/2,24);UI.toast('Something is emerging from the soil! Now use the Brush (4) to sweep it free.','good');this.rebuildHints();Game.autosave()},
  collect(a){
    const st=this.st;this.tiles[a.y*WW+a.x]=T_DUG;a.s='f';this.mmDirty=true;
    let gain=0,bonus=0;
    if(!a.first){a.first=true;const gap=st.time-st.lastFind;bonus=Math.round(750*Math.max(0,1-gap/600));gain=250+bonus;st.stats.finds++;st.lastFind=st.time}
    st.score+=gain;a.ft=st.time;
    SFX.sfx('collect');this.sparkle(a.x*TS+TS/2,a.y*TS+TS/2,60);this.cam.shake=3;this.p.cheer=1.5;
    this.rebuildHints();
    this.mouse.down=false;
    Game.autosave();
    UI.findCard(this.li,a.i,gain,bonus);
  },
  placeLamp(){
    const p=this.p,tx=Math.floor(p.x/TS),ty=Math.floor((p.y-this.PH+8)/TS);
    const L=this.st.lamps;
    const near=L.findIndex(l=>Math.abs(l[0]-tx)<=1&&Math.abs(l[1]-ty)<=1);
    if(near>=0){L.splice(near,1);SFX.sfx('click');UI.toast('Lamp picked up.');return}
    if(ty<=this.surf[clamp(tx,0,WW-1)]){UI.toast('Lamps are for underground — the sun is bright enough up here!');return}
    if(L.length>=80){UI.toast('You have placed all 80 lamps. Press L next to a lamp to pick it up.');return}
    L.push([tx,ty]);SFX.sfx('gem');this.sparkle(tx*TS+TS/2,ty*TS+TS/2,10,'#ffd27a');
  },
  /* ---------- update ---------- */
  update(dt){
    const st=this.st;
    st.time+=dt;if(this.p.cheer>0)this.p.cheer-=dt;if(this.p.land>0)this.p.land-=dt;
    this.updatePlayer(dt);this.updateDig(dt);this.updateNear(dt);
    const p=this.p,c=this.cam;
    // mouse world coords
    c.x=lerp(c.x,p.x+p.face*30,Math.min(1,dt*5));c.y=lerp(c.y,p.y-TS*1.2,Math.min(1,dt*6));
    if(c.shake>0)c.shake=Math.max(0,c.shake-dt*25);
    for(const q of this.parts){q.t+=dt;q.vy+=q.g*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;if(q.k==='chunk'){const tx=Math.floor(q.x/TS),ty=Math.floor(q.y/TS);if(this.solidAt(tx,ty)&&q.vy>0){q.vy*=-.3;q.vx*=.6;q.y=ty*TS-1}}}
    this.parts=this.parts.filter(q=>q.t<q.life);if(this.parts.length>700)this.parts.splice(0,this.parts.length-700);
    this.weather(dt);
  },
  anyOpenNear(x,y){for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(!this.solidAt(x+dx,y+dy))return true;return false},
  weather(dt){
    const w=this.wx,L=this.L,cv=Render.cv;
    const max=L.weather==='sand'?90:60;
    while(w.length<max)w.push({x:Math.random()*cv.width,y:Math.random()*cv.height,v:.4+Math.random(),a:Math.random()*6.28,s:Math.random()});
    for(const q of w){
      if(L.weather==='sand'){q.x+=(260*q.v)*dt;q.y+=Math.sin(q.a+=dt*2)*20*dt}
      else if(L.weather==='dust'){q.x+=(40*q.v)*dt;q.y+=Math.sin(q.a+=dt)*14*dt-4*dt}
      else{q.x+=(50+40*q.v)*dt;q.y+=(40+30*q.v)*dt;q.a+=dt*(1+q.s*2)}
      if(q.x>cv.width+20){q.x=-20;q.y=Math.random()*cv.height}
      if(q.y>cv.height+20){q.y=-20;q.x=Math.random()*cv.width}
    }
  },
  rockCol(s){return mix(this.L.rock,'#1a1410',s*.13)},
  /* ---------- textures ---------- */
  makeTextures(){
    const L=this.L,T={soil:[],dug:[],rock:[],brick:[],bed:[],crust:null};
    const mk=(f,seed,h=TS)=>{const c=document.createElement('canvas');c.width=TS;c.height=h;const g=c.getContext('2d');f(g,mulberry32(seed));return c};
    for(let s=0;s<5;s++){
      const [b,a]=L.soil[s];T.soil[s]=[];T.dug[s]=[];T.rock[s]=[];
      for(let v=0;v<4;v++){
        T.soil[s].push(mk((g,r)=>{
          const bb=shade(b,(v-1.5)*.035);
          const gr=g.createLinearGradient(0,0,0,TS);gr.addColorStop(0,shade(bb,.05));gr.addColorStop(1,shade(bb,-.05));g.fillStyle=gr;g.fillRect(0,0,TS,TS);
          for(let i=0;i<5;i++){const x=r()*TS,y=r()*TS,rad=5+r()*9;const c=r()<.5?a:shade(bb,r()<.5?.12:-.12);const rg=g.createRadialGradient(x,y,0,x,y,rad);rg.addColorStop(0,rgba(c,.35));rg.addColorStop(1,rgba(c,0));g.fillStyle=rg;g.fillRect(0,0,TS,TS)}
          for(let i=0;i<40;i++){g.globalAlpha=.3+r()*.45;g.fillStyle=r()<.4?shade(a,-.1):shade(bb,r()<.5?.2:-.22);const z=.8+r()*1.8;g.fillRect(r()*TS,r()*TS,z,z*(.6+r()*.6))}
          g.globalAlpha=.18;g.fillStyle=shade(bb,-.3);for(let i=0;i<2;i++){const y=r()*TS,x=r()*TS*.5;g.fillRect(x,y,4+r()*12,1)}
          g.globalAlpha=1;
          if(r()<.45){const x=4+r()*24,y=4+r()*24,w=1.4+r()*2,h=w*(.6+r()*.4),pc=mix(bb,L.rock,.45);g.fillStyle=shade(pc,-.2);g.beginPath();g.ellipse(x,y,w,h,r()*3,0,7);g.fill();g.fillStyle=shade(pc,.3);g.beginPath();g.ellipse(x-w*.3,y-h*.3,w*.4,h*.35,0,0,7);g.fill()}
          if(s===0&&r()<.5){g.strokeStyle=shade(bb,-.35);g.globalAlpha=.45;g.lineWidth=1;g.beginPath();let x=r()*TS,y=0;g.moveTo(x,y);for(let k=0;k<4;k++){x+=(r()-.5)*10;y+=8;g.lineTo(x,y)}g.stroke();g.globalAlpha=1}
        },s*100+v+7));
        T.dug[s].push(mk((g,r)=>{
          const d=shade(b,-.55);g.fillStyle=d;g.fillRect(0,0,TS,TS);
          for(let i=0;i<30;i++){g.globalAlpha=.25+r()*.3;g.fillStyle=shade(d,r()<.5?.18:-.25);g.fillRect(r()*TS,r()*TS,1+r()*2,1+r()*2)}
          g.globalAlpha=.18;g.strokeStyle=shade(d,.3);for(let i=0;i<3;i++){const x=r()*TS;g.beginPath();g.moveTo(x,0);g.lineTo(x+(r()-.5)*6,TS);g.stroke()}
          g.globalAlpha=1;
        },s*100+v+50));
        T.rock[s].push(mk((g,r)=>{
          const rc=this.rockCol(s);g.fillStyle=shade(rc,-.45);g.fillRect(0,0,TS,TS);
          const n=2+Math.floor(r()*2);
          for(let i=0;i<n;i++){const cx=6+r()*20,cy=6+r()*20,rad=8+r()*7;g.beginPath();for(let k=0;k<7;k++){const an=k/7*6.283,rr=rad*(.75+r()*.3);g.lineTo(cx+Math.cos(an)*rr,cy+Math.sin(an)*rr*.85)}g.closePath();
            const gr=g.createLinearGradient(cx-rad,cy-rad,cx+rad,cy+rad);gr.addColorStop(0,shade(rc,.28));gr.addColorStop(.6,rc);gr.addColorStop(1,shade(rc,-.3));g.fillStyle=gr;g.fill();g.strokeStyle=shade(rc,-.5);g.lineWidth=1;g.stroke();
            g.strokeStyle=shade(rc,-.35);g.beginPath();g.moveTo(cx-rad*.3,cy);g.lineTo(cx+rad*.1,cy+rad*.3);g.stroke()}
        },s*100+v+80));
      }
    }
    for(let v=0;v<2;v++){
      T.brick.push(mk((g,r)=>{const bc=L.brick;g.fillStyle=shade(bc,-.45);g.fillRect(0,0,TS,TS);
        for(let row=0;row<2;row++){const off=(row+v)%2?-8:0;for(let k=-1;k<3;k++){const x=off+k*16+1,y=row*16+1;const c=shade(bc,(r()-.5)*.22);const gr=g.createLinearGradient(0,y,0,y+14);gr.addColorStop(0,shade(c,.18));gr.addColorStop(1,shade(c,-.18));g.fillStyle=gr;g.fillRect(x,y,14,14);g.fillStyle='rgba(0,0,0,.15)';for(let q=0;q<5;q++)g.fillRect(x+r()*12,y+r()*12,1.5,1.5)}}},900+v));
      T.bed.push(mk((g,r)=>{g.fillStyle='#17131a';g.fillRect(0,0,TS,TS);for(let i=0;i<5;i++){g.fillStyle=shade('#2a2530',(r()-.5)*.4);g.beginPath();g.moveTo(r()*TS,r()*TS);g.lineTo(r()*TS,r()*TS);g.lineTo(r()*TS,r()*TS);g.fill()}},950+v));
    }
    T.ter=[];
    for(let k=0;k<9;k++){const im=PIC[`ter_${L.id}_${k}`];const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d');
      if(im&&im.width){for(let q=0;q<4;q++)g.drawImage(im,(q&1)*256,(q>>1)*256,256,256)}
      else{g.fillStyle=k<5?L.soil[k][0]:k===5?L.rock:k===6?L.brick:'#222';g.fillRect(0,0,512,512)}
      try{const d=g.getImageData(0,0,512,512).data;let s=0;for(let i=0;i<d.length;i+=4*97)s+=.3*d[i]+.59*d[i+1]+.11*d[i+2];const lum=s/(d.length/(4*97)),cap=k>=5?118:150;
        if(lum>cap){g.globalCompositeOperation='multiply';const f=Math.round(255*cap/lum);g.fillStyle=`rgb(${f},${f},${f})`;g.fillRect(0,0,512,512);g.globalCompositeOperation='source-over'}}catch(e){}
      T.ter.push(c)}
    // hero sprite strip + warm rim-light silhouette
    const hs=PIC['hero_'+this.hero.id];if(hs&&hs.width){const c=document.createElement('canvas');c.width=hs.width;c.height=hs.height;const g=c.getContext('2d');g.drawImage(hs,0,0);g.globalCompositeOperation='source-in';g.fillStyle='rgba(255,226,170,1)';g.fillRect(0,0,c.width,c.height);T.rim=c}
    // surface crust (drawn over top-exposed surface tiles)
    const grassy=L.weather!=='sand'&&L.weather!=='dust';
    T.crust=[0,1,2].map(v=>{const c=document.createElement('canvas');c.width=TS;c.height=TS+10;const g=c.getContext('2d'),r=mulberry32(999+v);
      if(grassy){const gc=L.id==='greece'?'#9aa34a':L.id==='china'?'#5f9a4a':'#6fa043';g.fillStyle=shade(gc,-.2);g.fillRect(0,9,TS,5);
        for(let i=0;i<16;i++){const x=r()*TS,h=4+r()*9;g.strokeStyle=shade(gc,(r()-.4)*.4);g.lineWidth=1.4;g.beginPath();g.moveTo(x,12);g.quadraticCurveTo(x+(r()-.5)*4,12-h*.5,x+(r()-.5)*5,12-h);g.stroke()}
        if(r()<.5){g.fillStyle=L.id==='china'?'#ffb7c9':L.id==='india'?'#ff9933':'#fff4b0';g.beginPath();g.arc(4+r()*24,4+r()*4,1.8,0,7);g.fill()}}
      else{const sc=shade(L.soil[0][0],.18);g.fillStyle=sc;g.beginPath();g.moveTo(0,11);for(let x=0;x<=TS;x+=4)g.lineTo(x,9+Math.sin(x*.4+v*2)*1.5);g.lineTo(TS,16);g.lineTo(0,16);g.fill();
        g.fillStyle=shade(sc,.2);for(let i=0;i<6;i++)g.fillRect(r()*TS,10+r()*4,2,1)}
      return c});
    // edge shading sprites
    const edge=(w,h,x0,y0,x1,y1,a)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');const gr=g.createLinearGradient(x0,y0,x1,y1);gr.addColorStop(0,`rgba(0,0,0,${a})`);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,w,h);return c};
    T.aoT=edge(TS,12,0,0,0,12,.55);T.aoB=edge(TS,10,0,10,0,0,.45);T.aoL=edge(12,TS,0,0,12,0,.5);T.aoR=edge(12,TS,12,0,0,0,.5);
    const glow=(col,size)=>{const c=document.createElement('canvas');c.width=c.height=size;const g=c.getContext('2d');const gr=g.createRadialGradient(size/2,size/2,0,size/2,size/2,size/2);gr.addColorStop(0,col);gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,size,size);return c};
    T.glowW=glow('rgba(255,255,255,1)',256);T.glowWarm=glow('rgba(255,190,100,.9)',256);T.glowGold=glow('rgba(255,225,140,.95)',128);
    this.tex=T;
  },
  /* ---------- background silhouettes ---------- */
  makeSilhouettes(){
    const L=this.L,id=L.id,W=2048,H=420;
    const far=document.createElement('canvas');far.width=W;far.height=H;const f=far.getContext('2d');
    const near=document.createElement('canvas');near.width=W;near.height=H;const n=near.getContext('2d');
    const r=mulberry32(77+LVIDX[id]);
    const farC=mix(L.sky[1],'#2a1e30',.5),nearC=mix(L.soil[0][1],'#1a120c',.5);
    const hills=(g,base,amp,col,fr)=>{g.fillStyle=col;g.beginPath();g.moveTo(0,H);for(let x=0;x<=W;x+=16){const t=x/W*Math.PI*2;g.lineTo(x,base-amp*(.5+.5*Math.sin(t*fr+1.3))*(.7+.3*Math.sin(t*fr*3.1)))}g.lineTo(W,H);g.fill()};
    const palm=(g,x,y,h,col)=>{g.strokeStyle=col;g.lineWidth=h*.06;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+h*.15,y-h*.5,x+h*.05,y-h);g.stroke();g.fillStyle=col;for(let k=0;k<7;k++){const a=-Math.PI/2+(k-3)*.5;g.beginPath();g.moveTo(x+h*.05,y-h);g.quadraticCurveTo(x+h*.05+Math.cos(a)*h*.35,y-h+Math.sin(a)*h*.35-h*.1,x+h*.05+Math.cos(a)*h*.55,y-h+Math.sin(a)*h*.3+h*.15);g.quadraticCurveTo(x+h*.05+Math.cos(a)*h*.3,y-h+Math.sin(a)*h*.2,x+h*.05,y-h);g.fill()}};
    const cypress=(g,x,y,h,col)=>{g.fillStyle=col;g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x-h*.14,y-h*.5,x,y-h);g.quadraticCurveTo(x+h*.14,y-h*.5,x,y);g.fill()};
    const tree=(g,x,y,h,col)=>{g.fillStyle=col;g.fillRect(x-h*.04,y-h*.5,h*.08,h*.5);for(let k=0;k<5;k++){g.beginPath();g.arc(x+(k-2)*h*.13,y-h*.6-Math.sin(k)*h*.12,h*.22,0,7);g.fill()}};
    const pine=(g,x,y,h,col)=>{g.fillStyle=col;g.fillRect(x-2,y-h*.3,4,h*.3);for(let k=0;k<3;k++){g.beginPath();g.moveTo(x-h*(.35-k*.08),y-h*(.25+k*.22));g.lineTo(x+h*(.35-k*.08),y-h*(.25+k*.22));g.lineTo(x,y-h*(.55+k*.22));g.fill()}};
    // far layer
    if(id==='china'){f.fillStyle=farC;for(let k=0;k<9;k++){const x=k*240+r()*80,h=180+r()*160;f.beginPath();f.moveTo(x-200,H);f.quadraticCurveTo(x-40,H-h*.6,x,H-h-60);f.quadraticCurveTo(x+40,H-h*.6,x+200,H);f.fill()}}
    hills(f,H-70,60,farC,3);
    f.fillStyle=farC;
    // near layer
    const nc=mix(nearC,L.sky[1],.12);
    hills(n,H-30,30,nc,5);
    for(let k=0;k<26;k++){const x=r()*W,y=H-30+r()*10,h=60+r()*80;
      if(id==='meso'||id==='egypt')palm(n,x,y,h,nc);else if(id==='greece'){r()<.6?cypress(n,x,y,h*1.2,nc):tree(n,x,y,h*.8,nc)}else if(id==='china')pine(n,x,y,h,nc);else tree(n,x,y,h,nc)}
    this.sil={far,near};
  }
};
