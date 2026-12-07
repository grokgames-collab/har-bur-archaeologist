'use strict';
/* ===== Renderer: parallax sky, tiles, hero, particles, lighting ===== */
const Render={
  cv:null,ctx:null,lc:null,lctx:null,dpr:1,vig:null,t:0,
  init(){this.cv=$('#game');this.ctx=this.cv.getContext('2d');this.lc=document.createElement('canvas');this.lctx=this.lc.getContext('2d');addEventListener('resize',()=>this.resize());this.resize()},
  resize(){
    this.dpr=Math.min(window.devicePixelRatio||1,1.5);
    const W=this.cv.width=Math.round(innerWidth*this.dpr),H=this.cv.height=Math.round(innerHeight*this.dpr);
    this.lc.width=Math.ceil(W/3);this.lc.height=Math.ceil(H/3);
    const v=this.vig=document.createElement('canvas');v.width=W;v.height=H;const g=v.getContext('2d');
    const gr=g.createRadialGradient(W/2,H/2,Math.min(W,H)*.35,W/2,H/2,Math.max(W,H)*.75);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(1,'rgba(0,0,0,.55)');g.fillStyle=gr;g.fillRect(0,0,W,H);
  },
  draw(dt){
    this.t+=dt;
    const D=Dig,c=this.ctx,W=this.cv.width,H=this.cv.height,L=D.L,T=D.tex,t=this.t;
    const z=D.cam.z=clamp(H/(TS*15.5),.7,3.2);
    const vw=W/z,vh=H/z;
    let cx=clamp(D.cam.x,vw/2,WW*TS-vw/2),cy=clamp(D.cam.y,vh/2,WH*TS-vh/2);
    if(D.cam.shake>0){cx+=(Math.random()-.5)*D.cam.shake;cy+=(Math.random()-.5)*D.cam.shake}
    const ox=Math.round(W/2-cx*z),oy=Math.round(H/2-cy*z);
    D.mouse.wx=(D.mouse.x*this.dpr-ox)/z;D.mouse.wy=(D.mouse.y*this.dpr-oy)/z;
    const surfY=oy+BASE*TS*z;
    c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='source-over';c.globalAlpha=1;
    c.fillStyle='#0d0907';c.fillRect(0,0,W,H);
    /* --- sky & parallax --- */
    if(surfY>-40){
      const gr=c.createLinearGradient(0,0,0,Math.max(10,surfY));gr.addColorStop(0,shade(L.sky[0],-.1));gr.addColorStop(1,L.sky[1]);c.fillStyle=gr;c.fillRect(0,0,W,surfY+8*z*TS);
      const im=PIC[L.bg];
      if(im&&im.width){
        let ih=Math.max(H*1.05,surfY*1.25),iw=ih*im.width/im.height;
        const iy=surfY-ih*.84;
        let px=-((cx*z*.06)%(iw*2));
        for(let k=0;k<4;k++){const x=px+k*iw;if(x>W)break;if(x+iw<0)continue;
          if(k%2===0)c.drawImage(im,x,iy,iw+1,ih);else{c.save();c.translate(x+iw,iy);c.scale(-1,1);c.drawImage(im,0,0,iw+1,ih);c.restore()}}
      }
      // drifting clouds of haze
      c.globalAlpha=.10;c.fillStyle='#fff';
      for(let k=0;k<5;k++){const x=((k*523+t*12-cx*z*.1)%(W+600)+W+600)%(W+600)-300,y=surfY-H*.55+k*31;c.beginPath();c.ellipse(x,y,220,22,0,0,7);c.fill()}
      c.globalAlpha=1;
      // god rays
      c.globalCompositeOperation='lighter';
      for(let k=0;k<4;k++){const x=((k*620-cx*z*.15+t*6)%(W+800)+W+800)%(W+800)-400;const a=.035+.02*Math.sin(t*.5+k);
        const g2=c.createLinearGradient(x,0,x+300,surfY);g2.addColorStop(0,`rgba(255,240,200,${a})`);g2.addColorStop(1,'rgba(255,240,200,0)');c.fillStyle=g2;
        c.beginPath();c.moveTo(x,0);c.lineTo(x+140,0);c.lineTo(x+460,surfY);c.lineTo(x+240,surfY);c.fill()}
      c.globalCompositeOperation='source-over';
    }
    /* --- world tiles --- */
    c.setTransform(z,0,0,z,ox,oy);
    const x0=Math.max(0,Math.floor(-ox/z/TS)-1),x1=Math.min(WW-1,Math.ceil((W-ox)/z/TS)+1),y0=Math.max(0,Math.floor(-oy/z/TS)-1),y1=Math.min(WH-1,Math.ceil((H-oy)/z/TS)+1);
    const tiles=D.tiles,strat=D.strat,hint=D.hint,TT=T.ter;
    const sol=(x,y)=>x<0||x>=WW||y>=WH?true:y<0?false:tiles[y*WW+x]>=2;
    /* camp props go BEHIND the ground tiles: dirt + grass are painted over their bases so nothing floats */
    if(x0<CAMP+4)this.camp(c,t,L);
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const i=y*WW+x,tt=tiles[i];
      if(tt===T_AIR){ // natural slope ramps soften the surface staircase
        if(y+1<WH&&tiles[i+WW]===T_SOIL&&D.surf&&y===D.surf[x]-1){const lS=x>0&&tiles[i-1]===T_SOIL,rS=x<WW-1&&tiles[i+1]===T_SOIL;
          if(lS!==rS){const X=x*TS,Y=y*TS;c.save();c.beginPath();if(lS){c.moveTo(X,Y);c.quadraticCurveTo(X+TS*.45,Y+TS*.55,X+TS+.6,Y+TS+.6);c.lineTo(X,Y+TS+.6)}else{c.moveTo(X+TS+.6,Y);c.quadraticCurveTo(X+TS*.55,Y+TS*.55,X,Y+TS+.6);c.lineTo(X+TS+.6,Y+TS+.6)}
            c.closePath();c.clip();c.drawImage(TT[strat[i+WW]],(x*TS)&511,(y*TS)&511,TS,TS,X,Y,TS+.6,TS+.6);c.restore();
            c.save();c.globalAlpha=L.weather==='sand'||L.weather==='dust'?.35:.7;c.strokeStyle=L.weather==='sand'||L.weather==='dust'?'rgba(255,240,200,.5)':'rgba(120,150,60,.9)';c.lineWidth=2.5;c.beginPath();
            if(lS){c.moveTo(X,Y);c.quadraticCurveTo(X+TS*.45,Y+TS*.55,X+TS,Y+TS)}else{c.moveTo(X+TS,Y);c.quadraticCurveTo(X+TS*.55,Y+TS*.55,X,Y+TS)}c.stroke();c.restore()}}
        continue}
      const X=x*TS,Y=y*TS,s=strat[i],hv=(hash2(x,y)*4)|0;
      const sx=(x*TS)&511,sy=(y*TS)&511;
      if(tt===T_DUG){
        c.drawImage(TT[7],sx,sy,TS,TS,X,Y,TS+.6,TS+.6);c.fillStyle=`rgba(46,24,10,${.10+s*.04})`;c.fillRect(X,Y,TS+.6,TS+.6);
        if(sol(x,y-1))c.drawImage(T.aoT,X,Y,TS+.6,12);
        if(sol(x,y+1))c.drawImage(T.aoB,X,Y+TS-10,TS+.6,10);
        if(sol(x-1,y))c.drawImage(T.aoL,X,Y,12,TS+.6);
        if(sol(x+1,y))c.drawImage(T.aoR,X+TS-12,Y,12,TS+.6);
        continue;
      }
      const tk=tt===T_SOIL?s:tt===T_ROCK?5:tt===T_BRICK?6:8;
      c.drawImage(TT[tk],sx,sy,TS,TS,X,Y,TS+.6,TS+.6);
      if(tt===T_ROCK&&s>1){c.fillStyle=`rgba(0,0,0,${(s-1)*.08})`;c.fillRect(X,Y,TS+.6,TS+.6)}
      if(tt===T_SOIL&&y>0){const j=i-WW;if(tiles[j]===T_SOIL&&strat[j]!==s){const u=TT[strat[j]];c.globalAlpha=.6;c.drawImage(u,sx,sy,TS,7,X,Y,TS+.6,7);c.globalAlpha=.3;c.drawImage(u,sx,sy+7,TS,7,X,Y+7,TS+.6,7);c.globalAlpha=1}}
      const nn=noise2(x/6,y/4,3);if(nn>.55){c.fillStyle=`rgba(0,0,0,${(nn-.55)*.4})`;c.fillRect(X,Y,TS+.6,TS+.6)}
      const up=tiles[(y-1)*WW+x],oT=y>0&&up<2,oB=!sol(x,y+1),oL=!sol(x-1,y),oR=!sol(x+1,y);
      if(oT){if(up===T_AIR){if(tt!==T_ROCK){c.globalAlpha=L.weather==='sand'||L.weather==='dust'?.4:.8;c.drawImage(T.crust[hv%3],X,Y-10,TS+.6,TS+10);c.globalAlpha=1}}else{c.fillStyle='rgba(255,236,200,.22)';c.fillRect(X,Y,TS+.6,2.5)}}
      if(oB){c.fillStyle='rgba(0,0,0,.38)';c.fillRect(X,Y+TS-3.5,TS+.6,3.5)}
      if(oL){c.fillStyle='rgba(0,0,0,.22)';c.fillRect(X,Y,2.5,TS)}
      if(oR){c.fillStyle='rgba(0,0,0,.22)';c.fillRect(X+TS-2.5,Y,2.5,TS)}
      const open=oT||oB||oL||oR;
      if(open&&tt!==T_BED){
        const hvv=hint[i];
        if(hvv){this.flecks(c,x,y,X,Y,hvv,t)}
        else if(hash2(x,y,77)<.022)this.flecks(c,x,y,X,Y,0,t);
      }
    }
    /* exposed artifacts */
    for(const a of D.st.arts){if(a.s!=='e')continue;if(a.x<x0||a.x>x1||a.y<y0||a.y>y1)continue;
      const X=a.x*TS+TS/2,Y=a.y*TS+TS/2,pul=.55+.25*Math.sin(t*4);
      c.globalCompositeOperation='lighter';c.globalAlpha=pul;c.drawImage(T.glowGold,X-40,Y-40,80,80);c.globalAlpha=1;c.globalCompositeOperation='source-over';
      const im=PIC[artKey(D.li,a.i)];const sc=D.strat[a.y*WW+a.x];
      c.save();c.beginPath();c.ellipse(X,Y,TS*.8,TS*.72,0,0,7);c.clip();
      c.drawImage(TT[7],(a.x*TS)&511,(a.y*TS)&511,TS*2,TS*2,X-TS,Y-TS,TS*2,TS*2);c.fillStyle='rgba(20,10,4,.35)';c.fillRect(X-TS,Y-TS,TS*2,TS*2);
      if(im&&im.width){const sz=TS*1.4;c.drawImage(im,X-sz/2,Y-sz/2+2,sz,sz)}
      const gg=c.createLinearGradient(0,Y+2,0,Y+TS*.75);gg.addColorStop(0,rgba(L.soil[sc][1],0));gg.addColorStop(1,rgba(L.soil[sc][1],.85));c.fillStyle=gg;c.fillRect(X-TS,Y,TS*2,TS);
      c.restore();
      c.strokeStyle=rgba(shade(L.soil[sc][0],-.35),.8);c.lineWidth=2.5;c.beginPath();c.ellipse(X,Y,TS*.8,TS*.72,0,0,7);c.stroke();
      c.strokeStyle=rgba(shade(L.soil[sc][0],.25),.5);c.lineWidth=1;c.beginPath();c.ellipse(X,Y-1,TS*.82,TS*.74,0,Math.PI*1.05,Math.PI*1.95);c.stroke();
    }
    if(x0<CAMP+4)this.fringe(c,t,L);
    /* lamps */
    for(const l of D.st.lamps){if(l[0]<x0||l[0]>x1||l[1]<y0||l[1]>y1)continue;this.lamp(c,l[0]*TS+TS/2,l[1]*TS+6,t)}
    /* base camp */
    /* target highlight & cracks */
    const tg=D.target();
    if(tg&&tg.t>=2&&D.on&&!D.paused){
      const X=tg.tx*TS,Y=tg.ty*TS;
      const col=tg.ok?`rgba(255,236,190,${.6+.25*Math.sin(t*6)})`:'rgba(255,110,90,.5)',L4=8;
      c.strokeStyle=col;c.lineWidth=1.6;c.lineCap='round';c.beginPath();
      for(const[cx,cy,dx,dy]of[[X,Y,1,1],[X+TS,Y,-1,1],[X,Y+TS,1,-1],[X+TS,Y+TS,-1,-1]]){c.moveTo(cx+dx*L4,cy);c.lineTo(cx,cy);c.lineTo(cx,cy+dy*L4)}c.stroke();
      const pr=D.dig.tx===tg.tx&&D.dig.ty===tg.ty?D.dig.prog:0;
      if(pr>0){
        c.fillStyle=`rgba(20,10,4,${pr*.28})`;c.fillRect(X,Y,TS,TS);
        const rg=mulberry32(tg.tx*977+tg.ty*131),n=1+Math.floor(pr*6);
        for(let k=0;k<n;k++){let x=X+16+(rg()-.5)*8,y=Y+16+(rg()-.5)*8,a=rg()*6.283;const len=7+pr*14;
          c.beginPath();c.moveTo(x,y);for(let j=0;j<5;j++){a+=(rg()-.5)*1.3;x+=Math.cos(a)*len/5;y+=Math.sin(a)*len/5;c.lineTo(clamp(x,X+1,X+TS-1),clamp(y,Y+1,Y+TS-1))}
          c.strokeStyle='rgba(25,12,5,.8)';c.lineWidth=1.1;c.stroke();c.strokeStyle='rgba(255,230,190,.18)';c.lineWidth=.6;c.save();c.translate(.8,.8);c.stroke();c.restore()}
        // progress arc
        c.strokeStyle='rgba(0,0,0,.45)';c.lineWidth=3;c.beginPath();c.arc(X+TS/2,Y-8,5,0,7);c.stroke();
        c.strokeStyle=D.tool==='brush'||D.tool==='trowel'?'#7ff0d4':'#ffd27a';c.lineWidth=2.2;c.beginPath();c.arc(X+TS/2,Y-8,5,-Math.PI/2,-Math.PI/2+pr*6.283);c.stroke();
      }
    }
    /* hero */
    this.hero(c,D.hero,D.p,t,tg);
    /* particles */
    for(const q of D.parts){const a=1-q.t/q.life;
      if(q.k==='chunk'){c.globalAlpha=Math.min(1,a*2);c.fillStyle=q.c;c.fillRect(q.x-q.s/2,q.y-q.s/2,q.s,q.s)}
      else if(q.k==='dust'){c.globalAlpha=a*.25;c.fillStyle=q.c;c.beginPath();c.arc(q.x,q.y,q.s*(1.5-a*.5),0,7);c.fill()}
      else if(q.k==='flash'){c.globalCompositeOperation='lighter';c.globalAlpha=a*.55;c.drawImage(T.glowWarm,q.x-q.s*2,q.y-q.s*2,q.s*4,q.s*4);c.globalCompositeOperation='source-over'}
      else{c.globalCompositeOperation='lighter';c.globalAlpha=a;c.fillStyle=q.c;c.beginPath();c.arc(q.x,q.y,q.s*a+0.5,0,7);c.fill();c.globalCompositeOperation='source-over'}}
    c.globalAlpha=1;
    /* --- lighting --- */
    c.setTransform(1,0,0,1,0,0);
    const darkStart=oy+(BASE+1.5)*TS*z;
    if(darkStart<H){
      const g=this.lctx,lw=this.lc.width,lh=this.lc.height,sc=lw/W;
      g.setTransform(1,0,0,1,0,0);g.globalCompositeOperation='source-over';g.clearRect(0,0,lw,lh);
      const gr=g.createLinearGradient(0,darkStart*sc,0,(darkStart+15*TS*z)*sc);gr.addColorStop(0,'rgba(8,5,14,0)');gr.addColorStop(.35,'rgba(8,5,14,.72)');gr.addColorStop(1,'rgba(6,4,10,.93)');
      g.fillStyle=gr;g.fillRect(0,0,lw,lh);
      g.globalCompositeOperation='destination-out';
      const P=D.p,lx=(P.x*z+ox)*sc,ly=((P.y-30)*z+oy)*sc;
      const R=5.2*TS*z*sc*(D.hero.perk==='lantern'?1.3:1)*(1+.03*Math.sin(t*9)+.02*Math.sin(t*23));
      g.drawImage(T.glowW,lx-R,ly-R,R*2,R*2);g.globalAlpha=.7;g.drawImage(T.glowW,lx-R*.6,ly-R*.6,R*1.2,R*1.2);g.globalAlpha=1;
      for(const l of D.st.lamps){const X=((l[0]+.5)*TS*z+ox)*sc,Y=((l[1]+.5)*TS*z+oy)*sc,r=3.8*TS*z*sc*(D.hero.perk==='lamp'?1.5:1)*(1+.04*Math.sin(t*7+l[0]));if(X<-r||X>lw+r||Y<-r||Y>lh+r)continue;g.drawImage(T.glowW,X-r,Y-r,r*2,r*2)}
      for(const a of D.st.arts){if(a.s!=='e')continue;const X=((a.x+.5)*TS*z+ox)*sc,Y=((a.y+.5)*TS*z+oy)*sc,r=1.6*TS*z*sc;g.drawImage(T.glowW,X-r,Y-r,r*2,r*2)}
      for(const q of D.parts){if(q.k!=='spark')continue;const X=(q.x*z+ox)*sc,Y=(q.y*z+oy)*sc,r=10*z*sc;g.drawImage(T.glowW,X-r,Y-r,r*2,r*2)}
      g.globalCompositeOperation='source-over';
      c.drawImage(this.lc,0,0,W,H);
      // warm additive glow
      c.globalCompositeOperation='lighter';
      const depthK=clamp((H/2-darkStart)/(H*.5),0,1);
      if(depthK>0){c.globalAlpha=.22*depthK;const r2=R/sc*.9;c.drawImage(T.glowWarm,lx/sc-r2,ly/sc-r2,r2*2,r2*2);
        c.globalAlpha=.16;for(const l of D.st.lamps){const X=(l[0]+.5)*TS*z+ox,Y=(l[1]+.5)*TS*z+oy,r=3*TS*z;if(X<-r||X>W+r||Y<-r||Y>H+r)continue;c.drawImage(T.glowWarm,X-r,Y-r,r*2,r*2)}}
      c.globalAlpha=1;c.globalCompositeOperation='source-over';
    }
    /* weather (only near the surface) */
    const wk=clamp(surfY/H*1.6,0,1);
    if(wk>0){c.globalAlpha=wk;const lw=L.weather;
      for(const q of D.wx){if(q.y>surfY+20)continue;
        if(lw==='sand'){c.strokeStyle='rgba(255,226,160,.35)';c.lineWidth=1.2*this.dpr;c.beginPath();c.moveTo(q.x,q.y);c.lineTo(q.x-14*q.v*this.dpr,q.y);c.stroke()}
        else if(lw==='dust'){c.fillStyle='rgba(255,236,200,.35)';c.beginPath();c.arc(q.x,q.y,(1+q.s*1.6)*this.dpr,0,7);c.fill()}
        else{const col=lw==='petals'?['#ff9933','#ffd166','#ff5d8f'][q.s*3|0]:lw==='blossom'?'#ffc4d6':'#a8b86a';c.save();c.translate(q.x,q.y);c.rotate(q.a);c.scale(1,Math.abs(Math.sin(q.a*1.3))*.8+.2);c.fillStyle=col;c.globalAlpha=wk*.85;c.beginPath();c.ellipse(0,0,4*this.dpr,2.2*this.dpr,0,0,7);c.fill();c.restore()}}
      c.globalAlpha=1}
    if(darkStart<H*.7)this.motes(c,ox,oy,z,t,D.p);
    c.drawImage(this.vig,0,0);
    this.cursor(c,W,H,t);
  },
  flecks(c,x,y,X,Y,v,t){
    // very subtle: one or two tiny specks of pottery/charcoal/bone — natural pebbles (v=0) look the same
    const n=v?1+(hash2(x,y,5)<.5?1:0):1;
    for(let k=0;k<n;k++){
      const h1=hash2(x,y,k*3+1),h2=hash2(x,y,k*3+2),h3=hash2(x,y,k*3+3);
      const fx=X+5+h1*22,fy=Y+5+h2*22,kind=(h3*3)|0;
      c.globalAlpha=.78;
      if(kind===0){c.fillStyle='#a8452a';c.beginPath();c.moveTo(fx,fy);c.lineTo(fx+2.4,fy+.6);c.lineTo(fx+.9,fy+2);c.fill()}
      else if(kind===1){c.fillStyle='#1a1310';c.beginPath();c.arc(fx,fy,1.1,0,7);c.fill()}
      else{c.fillStyle='#e6dcc0';c.fillRect(fx,fy,2,1)}
      c.globalAlpha=1;
    }
  },
  lamp(c,x,y,t){
    const im=PIC.tool_lamp;if(!im||!im.width)return;
    const h=22,w=h*im.width/im.height,sw=Math.sin(t*1.7+x)*.06;
    c.save();c.translate(x,y-4);c.rotate(sw);c.strokeStyle='rgba(40,30,20,.9)';c.lineWidth=1;c.beginPath();c.moveTo(0,-4);c.lineTo(0,2);c.stroke();c.drawImage(im,-w/2,1,w,h);c.restore();
    c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.35+.1*Math.sin(t*11+x);c.drawImage(Dig.tex.glowWarm,x-26,y-12,52,52);c.restore();
  },
  /* foreground ground-cover painted OVER every prop base: soil mounds + pebbles (sand/dust sites) or grass tufts (green sites) */
  fringe(c,t,L){
    const sandy=L.weather==='sand'||L.weather==='dust',base=L.soil[0][0];
    for(const pr of CAMP_PROPS){const gy=Dig.footY(pr.x,pr.w),n=Math.max(4,Math.round(pr.w/8)),x0=pr.x-pr.w*.52,sw=pr.w*1.04,sd=(pr.x|0)+7;
      for(let k=0;k<n;k++){const r1=hash2(k,sd,31),r2=hash2(k,sd,32),r3=hash2(k,sd,33);const x=x0+(k+r1*.8)/n*sw,rx=4+r2*8,ry=1.4+r3*2.4;
        c.fillStyle=sandy?shade(base,r3*.07-.03):shade(mix(base,'#4d6b25',.35),r3*.12-.04);c.beginPath();c.ellipse(x,gy+.8,rx,ry,0,Math.PI,2*Math.PI);c.fill();
        if(r1>.55){c.fillStyle=`rgba(0,0,0,${.10+.08*r2})`;c.beginPath();c.ellipse(x+rx*.15,gy+1.2,rx*.9,.9,0,0,7);c.fill()}}
      const m=Math.round(pr.w/9);
      for(let k=0;k<m;k++){const r1=hash2(k,sd,41),r2=hash2(k,sd,42),x=x0+(k+r1)/m*sw;
        if(sandy||r2<.22){const pc=mix(base,'#6a5636',.55);c.fillStyle=shade(pc,-.12);c.beginPath();c.ellipse(x,gy-.2,1.6+r2*2.4,1.1+r2*1.4,0,Math.PI,2*Math.PI);c.fill();c.fillStyle=shade(pc,.25);c.fillRect(x-.6,gy-1.6-r2,1.3,.8)}
        if(!sandy){const g=['#86ab3f','#5f8a30','#a2c150','#6d9636'][(r1*4)|0],hh=4+r2*7,sway=Math.sin(t*1.7+k*1.3+pr.x)*1.3;c.strokeStyle=g;c.lineWidth=1.3;c.lineCap='round';c.beginPath();c.moveTo(x,gy+1);c.quadraticCurveTo(x+sway*.4,gy-hh*.55,x+sway+(r1-.5)*3,gy-hh);c.stroke()}}}
  },
  propDraw(c,pr,contact){const im=PIC['prop_'+pr.n];if(!im||!im.width)return null;const sc=pr.w/im.width,h=im.height*sc;
    if(pr.rot){const px=pr.x-pr.w/2+pr.pivot[0]*sc;c.save();c.translate(px,contact);c.rotate(pr.rot*Math.PI/180);c.drawImage(im,-pr.pivot[0]*sc,-(pr.pivot[1]+1)*sc,pr.w,h);c.restore()}
    else c.drawImage(im,pr.x-pr.w/2,contact-(pr.foot+1)*sc,pr.w,h);
    return{sc,h,top:contact-(pr.foot+1)*sc}},
  camp(c,t,L){
    for(const pr of CAMP_PROPS){const lay=Dig.propLayout(pr),d=this.propDraw(c,pr,lay.contact);
      if(d&&pr.n==='sign'){ // centre both lines in the board rectangle (source rows 36..152)
        const mid=(d.top+36*d.sc+d.top+152*d.sc)/2;
        c.fillStyle='#3a1f0a';c.textAlign='center';c.textBaseline='middle';
        c.font='15px Bungee';c.fillText('MUSEUM',pr.x,mid-9);c.font='600 12px Fredoka';c.fillText('press M',pr.x,mid+10);c.textBaseline='alphabetic'}}
    const gyM=Dig.footY(11*TS,320),gyL=Dig.footY(5.3*TS,40);
    c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.25+.05*Math.sin(t*3);c.drawImage(Dig.tex.glowWarm,11*TS-80,gyM-140,160,160);c.globalAlpha=.3;c.drawImage(Dig.tex.glowWarm,5.3*TS+2-30,gyL-110,60,60);c.restore();
  },
  hero(c,h,p,t,tg){
    const D=Dig,im=PIC['hero_'+h.id],M=window.SPRMETA&&SPRMETA[h.id],CS=200;
    const sd=D.shadow();
    if(sd.a>0.02){c.fillStyle=`rgba(0,0,0,${sd.a})`;c.beginPath();c.ellipse(sd.x,sd.y,sd.rx,sd.ry,0,0,7);c.fill()}
    if(!im||!im.width||!M)return;
    let f=0,bobY=0,sx=1,sy=1,ox=0;
    const digging=D.mouse.down&&tg&&tg.ok&&D.on&&!D.paused;
    if(p.cheer>0){f=11;bobY=-Math.abs(Math.sin((1.5-p.cheer)*6.5))*12}
    else if(digging){const si={pick:.3,shovel:.36,trowel:.24,brush:.32}[D.tool],ph=1-clamp(D.dig.snd/si,0,1);
      if(D.tool==='pick'){f=ph<.4?5:4;if(ph<.12){sy=.95;sx=1.05}}
      else if(D.tool==='shovel'){f=ph<.5?6:7;if(ph<.1){sy=.97;sx=1.03}}
      else if(D.tool==='trowel'){f=8;ox=Math.sin(t*26)*1.1}
      else{f=9;ox=Math.sin(t*15)*1.5}}
    else if(p.climb){f=10;bobY=Math.sin(p.walk*1.3)*1.4}
    else if(!p.ground){f=p.vy<0?1:3}
    else if(Math.abs(p.vx)>25){f=[1,2,3,2][Math.floor(p.walk*.9)%4];bobY=-Math.abs(Math.sin(p.walk*1.4))*1.3}
    else{sy=1+Math.sin(t*2.3)*.013}
    if(p.land>0){const k=p.land/.18;sy*=1-.11*k;sx*=1+.09*k}
    const m=M[f],m0=M[0],k=60/(m0[0]-m0[1]);
    const ax=(f<=3||f>=10)?m[2]:m0[2];
    c.save();c.translate(p.x+ox*p.face,p.y+bobY);c.scale(p.face*sx*k,sy*k);c.translate(-ax,-m[0]);
    if(D.tex.rim){c.globalAlpha=.6;c.drawImage(D.tex.rim,f*CS,0,CS,CS,-3,-3,CS,CS);c.globalAlpha=1}
    const N=12,sh=CS/N,top=m[1],bot=m[0],sp=Math.min(1,Math.abs(p.vx)/200);
    for(let i=0;i<N;i++){const y0=i*sh,yc=(y0+sh/2-top)/(bot-top);let off=0;
      if(yc<.42){const w=(.42-yc)/.42;off=(-sp*7+Math.sin(t*3.2+i*.7)*.9-(p.vy<0?0:Math.min(4,p.vy/120)))*w}
      else if(yc>.55&&yc<.8&&sp>0){off=Math.sin(p.walk*1.4+i)*.6*sp}
      c.drawImage(im,f*CS,y0,CS,sh+.6,off,y0,CS,sh+.6)}
    c.restore();
  },
  cursor(c,W,H,t){
    const D=Dig;if(!D.mouse.in||D.paused)return;const im=PIC['tool_'+D.tool];if(!im||!im.width)return;
    const x=D.mouse.x*this.dpr,y=D.mouse.y*this.dpr,s=40*this.dpr,tg=D.target();
    const sw=D.mouse.down&&tg&&tg.ok?Math.sin(t*20)*.35:0;
    c.save();c.translate(x,y);c.rotate(-.35+sw);c.shadowColor='rgba(0,0,0,.6)';c.shadowBlur=8*this.dpr;c.drawImage(im,-s*.15,-s*.85,s,s*im.height/im.width);c.restore();
    c.fillStyle=tg&&tg.ok?'rgba(255,240,200,.9)':'rgba(255,120,100,.8)';c.beginPath();c.arc(x,y,2.5*this.dpr,0,7);c.fill();
  },
  motes(c,ox,oy,z,t,P){
    c.save();c.globalCompositeOperation='lighter';
    for(let i=0;i<46;i++){const a=hash2(i,3)*6.283,r=(30+hash2(i,4)*150);const x=P.x+Math.cos(a+t*.05*(hash2(i,5)-.5))*r+Math.sin(t*.4+i)*12,y=P.y-30+Math.sin(a)*r*.7+((t*6*(.3+hash2(i,6)))%60)-30;
      const d=Math.hypot(x-P.x,y-P.y+30)/180;if(d>1)continue;c.globalAlpha=(1-d)*.55*(.5+.5*Math.sin(t*2+i));c.fillStyle='#ffe2b0';c.beginPath();c.arc(x*z+ox,y*z+oy,(.6+hash2(i,7)*1.2)*z,0,7);c.fill()}
    c.restore();
  }
};
