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
    const z=D.cam.z=clamp(H/(TS*18.5),.7,3);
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
      // silhouettes
      const sil=D.sil,s1=z*.62;
      const drawLayer=(img,par,yoff,sc,alpha)=>{const w=img.width*sc,h=img.height*sc;let x=-((cx*z*par)%w);if(x>0)x-=w;c.globalAlpha=alpha;for(;x<W;x+=w)c.drawImage(img,x,surfY-h+yoff*z,w+1,h);c.globalAlpha=1};
      drawLayer(sil.far,.2,4,s1,.4);
      drawLayer(sil.near,.45,6,s1*.9,.92);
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
    const tiles=D.tiles,strat=D.strat,hint=D.hint;
    const sol=(x,y)=>x<0||x>=WW||y>=WH?true:y<0?false:tiles[y*WW+x]>=2;
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
      const i=y*WW+x,tt=tiles[i];if(tt===T_AIR)continue;
      const X=x*TS,Y=y*TS,s=strat[i],hv=(hash2(x,y)*4)|0;
      if(tt===T_DUG){
        c.drawImage(T.dug[s][hv],X,Y,TS+.6,TS+.6);
        if(sol(x,y-1))c.drawImage(T.aoT,X,Y,TS+.6,12);
        if(sol(x,y+1))c.drawImage(T.aoB,X,Y+TS-10,TS+.6,10);
        if(sol(x-1,y))c.drawImage(T.aoL,X,Y,12,TS+.6);
        if(sol(x+1,y))c.drawImage(T.aoR,X+TS-12,Y,12,TS+.6);
        continue;
      }
      const img=tt===T_SOIL?T.soil[s][hv]:tt===T_ROCK?T.rock[s][hv]:tt===T_BRICK?T.brick[hv&1]:T.bed[hv&1];
      c.drawImage(img,X,Y,TS+.6,TS+.6);
      const nn=noise2(x/6,y/4,3);if(nn>.55){c.fillStyle=`rgba(0,0,0,${(nn-.55)*.4})`;c.fillRect(X,Y,TS+.6,TS+.6)}
      const up=tiles[(y-1)*WW+x],oT=y>0&&up<2,oB=!sol(x,y+1),oL=!sol(x-1,y),oR=!sol(x+1,y);
      if(oT){if(up===T_AIR){if(tt!==T_ROCK)c.drawImage(T.crust[hv%3],X,Y-10,TS+.6,TS+10)}else{c.fillStyle='rgba(255,236,200,.22)';c.fillRect(X,Y,TS+.6,2.5)}}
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
      const im=PIC[artKey(D.li,a.i)];if(im&&im.width){const sz=TS*1.25;c.save();c.beginPath();c.rect(X-TS/2-3,Y-TS/2-3,TS+6,TS+6);c.clip();c.globalAlpha=.95;c.drawImage(im,X-sz/2,Y-sz/2+3,sz,sz);c.restore();c.globalAlpha=1}
      c.fillStyle=rgba(L.soil[D.strat[a.y*WW+a.x]][0],.55);c.fillRect(X-TS/2,Y+TS/2-7,TS,7);
    }
    /* lamps */
    for(const l of D.st.lamps){if(l[0]<x0||l[0]>x1||l[1]<y0||l[1]>y1)continue;this.lamp(c,l[0]*TS+TS/2,l[1]*TS+6,t)}
    /* base camp */
    if(x0<CAMP+4)this.camp(c,t,L);
    /* target highlight & cracks */
    const tg=D.target();
    if(tg&&tg.t>=2&&D.on&&!D.paused){
      const X=tg.tx*TS,Y=tg.ty*TS;
      c.lineWidth=1.5;c.strokeStyle=tg.ok?`rgba(255,240,200,${.55+.25*Math.sin(t*6)})`:'rgba(255,90,80,.45)';c.strokeRect(X+1,Y+1,TS-2,TS-2);
      const pr=D.dig.tx===tg.tx&&D.dig.ty===tg.ty?D.dig.prog:0;
      if(pr>0){c.strokeStyle='rgba(20,10,4,.85)';c.lineWidth=1.6;const n=Math.ceil(pr*7);c.beginPath();for(let k=0;k<n;k++){const a=k*2.4+tg.tx,len=4+pr*12;c.moveTo(X+16,Y+16);c.lineTo(X+16+Math.cos(a)*len,Y+16+Math.sin(a)*len);c.lineTo(X+16+Math.cos(a+.4)*len*1.3,Y+16+Math.sin(a+.4)*len*1.3)}c.stroke();
        c.fillStyle='rgba(0,0,0,.5)';c.fillRect(X,Y-7,TS,4);c.fillStyle=D.tool==='brush'||D.tool==='trowel'?'#5ee6c8':'#ffd27a';c.fillRect(X,Y-7,TS*pr,4)}
    }
    /* hero */
    this.hero(c,D.hero,D.p,t,tg);
    /* particles */
    for(const q of D.parts){const a=1-q.t/q.life;
      if(q.k==='chunk'){c.globalAlpha=Math.min(1,a*2);c.fillStyle=q.c;c.fillRect(q.x-q.s/2,q.y-q.s/2,q.s,q.s)}
      else if(q.k==='dust'){c.globalAlpha=a*.25;c.fillStyle=q.c;c.beginPath();c.arc(q.x,q.y,q.s*(1.5-a*.5),0,7);c.fill()}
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
      for(const l of D.st.lamps){const X=((l[0]+.5)*TS*z+ox)*sc,Y=((l[1]+.5)*TS*z+oy)*sc,r=3.8*TS*z*sc*(1+.04*Math.sin(t*7+l[0]));if(X<-r||X>lw+r||Y<-r||Y>lh+r)continue;g.drawImage(T.glowW,X-r,Y-r,r*2,r*2)}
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
    /* survey rings */
    for(const r of D.rings){const a=1-r.t/1.6;c.strokeStyle=`rgba(94,230,200,${a*.8})`;c.lineWidth=3*z;c.beginPath();c.arc(r.x*z+ox,r.y*z+oy,r.r*z,0,7);c.stroke();c.strokeStyle=`rgba(94,230,200,${a*.3})`;c.lineWidth=12*z;c.stroke()}
    /* weather (only near the surface) */
    const wk=clamp(surfY/H*1.6,0,1);
    if(wk>0){c.globalAlpha=wk;const lw=L.weather;
      for(const q of D.wx){if(q.y>surfY+20)continue;
        if(lw==='sand'){c.strokeStyle='rgba(255,226,160,.35)';c.lineWidth=1.2*this.dpr;c.beginPath();c.moveTo(q.x,q.y);c.lineTo(q.x-14*q.v*this.dpr,q.y);c.stroke()}
        else if(lw==='dust'){c.fillStyle='rgba(255,236,200,.35)';c.beginPath();c.arc(q.x,q.y,(1+q.s*1.6)*this.dpr,0,7);c.fill()}
        else{const col=lw==='petals'?['#ff9933','#ffd166','#ff5d8f'][q.s*3|0]:lw==='blossom'?'#ffc4d6':'#a8b86a';c.save();c.translate(q.x,q.y);c.rotate(q.a);c.scale(1,Math.abs(Math.sin(q.a*1.3))*.8+.2);c.fillStyle=col;c.globalAlpha=wk*.85;c.beginPath();c.ellipse(0,0,4*this.dpr,2.2*this.dpr,0,0,7);c.fill();c.restore()}}
      c.globalAlpha=1}
    c.drawImage(this.vig,0,0);
  },
  flecks(c,x,y,X,Y,v,t){
    const n=v===2?4:v===1?2:1;
    for(let k=0;k<n;k++){
      const h1=hash2(x,y,k*3+1),h2=hash2(x,y,k*3+2),h3=hash2(x,y,k*3+3);
      const fx=X+4+h1*24,fy=Y+4+h2*24;
      const kind=(h3*3)|0;
      if(kind===0){c.fillStyle='#b8492a';c.beginPath();c.moveTo(fx,fy);c.lineTo(fx+3.2,fy+.8);c.lineTo(fx+1.2,fy+2.8);c.fill();c.fillStyle='#e07a4f';c.fillRect(fx+.6,fy+.6,1.2,.8)}
      else if(kind===1){c.fillStyle='#16110e';c.beginPath();c.arc(fx,fy,1.5,0,7);c.fill();c.fillRect(fx+1,fy+1,1.2,1.2)}
      else{c.fillStyle=v===2?'#4fc3a1':'#efe3c4';c.fillRect(fx,fy,2.6,1.4)}
    }
    if(v===2){const tw=Math.sin(t*2.6+hash2(x,y,9)*40);if(tw>.94){const a=(tw-.94)/.06,fx=X+6+hash2(x,y,11)*20,fy=Y+6+hash2(x,y,12)*20,s=5*a;c.save();c.globalCompositeOperation='lighter';c.strokeStyle=`rgba(255,250,220,${a})`;c.lineWidth=1.2;c.beginPath();c.moveTo(fx-s,fy);c.lineTo(fx+s,fy);c.moveTo(fx,fy-s);c.lineTo(fx,fy+s);c.stroke();c.restore()}}
  },
  lamp(c,x,y,t){
    c.strokeStyle='#3a2a1a';c.lineWidth=1.5;c.beginPath();c.moveTo(x,y-6);c.lineTo(x,y);c.stroke();
    c.fillStyle='#4a3420';c.fillRect(x-5,y,10,3);c.fillRect(x-5,y+13,10,3);
    const f=.85+.15*Math.sin(t*11+x);c.fillStyle=`rgba(255,${200+40*f|0},120,1)`;c.fillRect(x-4,y+3,8,10);
    c.fillStyle='#fff6d0';c.beginPath();c.arc(x,y+8,2.2*f,0,7);c.fill();
    c.strokeStyle='#4a3420';c.lineWidth=1;c.strokeRect(x-4,y+3,8,10);
  },
  camp(c,t,L){
    const gy=BASE*TS;
    // museum tent
    const mx=11*TS;
    c.fillStyle='rgba(0,0,0,.25)';c.beginPath();c.ellipse(mx,gy,150,10,0,0,7);c.fill();
    const stripes=10;for(let k=0;k<stripes;k++){c.fillStyle=k%2?L.accent:'#f4ead2';c.beginPath();const a=mx-140+k*28,b=a+28;c.moveTo(a,gy);c.lineTo(b,gy);c.lineTo(mx+(b-mx)*.45,gy-120);c.lineTo(mx+(a-mx)*.45,gy-120);c.fill()}
    c.fillStyle='#f4ead2';c.beginPath();c.moveTo(mx-70,gy-118);c.quadraticCurveTo(mx,gy-190,mx+70,gy-118);c.fill();
    c.fillStyle=shade(L.accent,-.3);c.beginPath();c.moveTo(mx-26,gy);c.lineTo(mx-18,gy-70);c.quadraticCurveTo(mx,gy-84,mx+18,gy-70);c.lineTo(mx+26,gy);c.fill();
    c.fillStyle='rgba(255,210,120,.55)';c.beginPath();c.moveTo(mx-18,gy);c.lineTo(mx-12,gy-60);c.quadraticCurveTo(mx,gy-70,mx+12,gy-60);c.lineTo(mx+18,gy);c.fill();
    c.strokeStyle='#5a3a1e';c.lineWidth=3;c.beginPath();c.moveTo(mx,gy-180);c.lineTo(mx,gy-232);c.stroke();
    c.fillStyle=L.accent;c.beginPath();c.moveTo(mx,gy-232);for(let k=0;k<=8;k++)c.lineTo(mx+k*6,gy-228+Math.sin(t*5+k*.8)*3);for(let k=8;k>=0;k--)c.lineTo(mx+k*6,gy-212+Math.sin(t*5+k*.8)*3);c.fill();
    // sign
    c.fillStyle='#6b4423';c.fillRect(mx+100,gy-58,5,58);c.fillRect(mx+150,gy-58,5,58);
    c.fillStyle='#e8d2a0';c.fillRect(mx+88,gy-80,80,36);c.strokeStyle='#6b4423';c.lineWidth=3;c.strokeRect(mx+88,gy-80,80,36);
    c.fillStyle='#3a1f0a';c.font='12px Bungee';c.textAlign='center';c.fillText('MUSEUM',mx+128,gy-62);c.font='10px Fredoka';c.fillText('press M',mx+128,gy-50);
    // supply tent
    const sx=26*TS;c.fillStyle='#7b6a45';c.beginPath();c.moveTo(sx-60,gy);c.lineTo(sx,gy-70);c.lineTo(sx+60,gy);c.fill();c.fillStyle='#5d4f33';c.beginPath();c.moveTo(sx-14,gy);c.lineTo(sx,gy-50);c.lineTo(sx+14,gy);c.fill();
    // crates & sieve
    const crate=(x,y,s)=>{c.fillStyle='#9a6a3a';c.fillRect(x,y-s,s,s);c.strokeStyle='#5a3a1a';c.lineWidth=2;c.strokeRect(x,y-s,s,s);c.beginPath();c.moveTo(x,y-s);c.lineTo(x+s,y);c.stroke()};
    crate(18*TS,gy,30);crate(18*TS+32,gy,26);crate(18*TS+12,gy-30,22);
    c.strokeStyle='#5a3a1a';c.lineWidth=3;c.beginPath();c.moveTo(21*TS,gy);c.lineTo(21*TS+14,gy-30);c.moveTo(21*TS+56,gy);c.lineTo(21*TS+42,gy-30);c.stroke();
    c.fillStyle='#8a6a3a';c.fillRect(21*TS+4,gy-36,52,8);c.strokeStyle='rgba(40,30,20,.6)';c.lineWidth=1;for(let k=0;k<8;k++){c.beginPath();c.moveTo(21*TS+6+k*6,gy-36);c.lineTo(21*TS+6+k*6,gy-28);c.stroke()}
    // grid stakes with string
    c.strokeStyle='#e8e0d0';c.lineWidth=1;c.beginPath();c.moveTo(30*TS,gy-10);c.lineTo(35*TS,gy-10);c.stroke();
    for(let k=0;k<=5;k++){c.fillStyle='#d24a2a';c.fillRect(30*TS+k*TS-1.5,gy-14,3,14)}
    // lantern post
    c.fillStyle='#4a3420';c.fillRect(33*TS,gy-80,4,80);this.lamp(c,33*TS+2,gy-80,t);
  },
  hero(c,h,p,t,tg){
    const D=Dig;
    c.save();c.translate(p.x,p.y);
    c.fillStyle='rgba(0,0,0,.28)';c.beginPath();c.ellipse(0,0,11,3,0,0,7);c.fill();
    c.scale(p.face,1);
    const sw=Math.sin(p.walk)*(p.ground||p.climb?1:.25),bob=Math.abs(Math.sin(p.walk))*1.5*(p.ground?1:0);
    const pants=shade(h.outfit,-.35),boot='#3a2414';
    const leg=(lx,a)=>{c.save();c.translate(lx,-14);c.rotate(a*.55);c.fillStyle=pants;c.beginPath();c.roundRect(-3,0,6,12,2);c.fill();c.fillStyle=boot;c.beginPath();c.roundRect(-3.2,10,8,4,2);c.fill();c.restore()};
    leg(-3,-sw);leg(3,sw);
    // back arm
    c.save();c.translate(-4,-28+bob);c.rotate(.3-sw*.5);c.fillStyle=shade(h.outfit,-.15);c.beginPath();c.roundRect(-2.5,0,5,11,2);c.fill();c.fillStyle=h.skin;c.beginPath();c.arc(0,12,2.6,0,7);c.fill();c.restore();
    // body
    c.fillStyle=h.outfit;c.beginPath();c.roundRect(-7.5,-31+bob,15,18,4);c.fill();
    c.fillStyle=shade(h.outfit,.2);c.fillRect(-7.5,-31+bob,15,3);
    c.fillStyle='#3a2414';c.fillRect(-7.5,-17+bob,15,2.5);c.fillStyle='#d9b45a';c.fillRect(-1.5,-17+bob,3,2.5);
    c.strokeStyle=h.color;c.lineWidth=2;c.beginPath();c.moveTo(-6,-30+bob);c.lineTo(6,-16+bob);c.stroke();
    c.fillStyle=shade(h.color,-.2);c.beginPath();c.roundRect(-10,-19+bob,6,6,1.5);c.fill();
    // head
    const hy=-41+bob,id=h.id;
    c.fillStyle=h.hair;
    if(id==='priya'||id==='elena'){c.beginPath();c.ellipse(-4,hy+8,7,10,0,0,7);c.fill()}
    if(id==='priya'){c.fillRect(-9,hy+10,4,14)}
    if(id==='kai'){c.beginPath();c.arc(-8,hy-7,4.5,0,7);c.fill()}
    c.fillStyle=h.skin;c.beginPath();c.arc(1,hy,10,0,7);c.fill();
    c.beginPath();c.roundRect(-2,hy+7,5,5,1);c.fill();
    // hair top
    c.fillStyle=h.hair;c.beginPath();c.arc(0,hy-2,10.5,Math.PI*1.02,Math.PI*1.98);c.lineTo(11,hy+1);
    if(id==='kenji'){c.lineTo(9,hy-8);c.lineTo(13,hy-10);c.lineTo(7,hy-12);c.lineTo(9,hy-17);c.lineTo(2,hy-14);c.lineTo(0,hy-20);c.lineTo(-4,hy-13)}
    else if(id==='liam'){c.lineTo(8,hy-5);c.lineTo(5,hy-3);c.lineTo(4,hy-6);c.lineTo(1,hy-3)}
    else{c.lineTo(8,hy-4);c.lineTo(6,hy-1);c.lineTo(4,hy-5);c.lineTo(1,hy-2);c.lineTo(-1,hy-6)}
    c.lineTo(-9,hy+4);c.lineTo(-10,hy-2);c.fill();
    if(id==='zaid'){for(let k=0;k<6;k++){c.beginPath();c.arc(-8+k*3.4,hy-10+Math.sin(k)*1.5,3.2,0,7);c.fill()}}
    if(id==='meilin'){c.beginPath();c.arc(-7,hy-10,4.2,0,7);c.arc(6,hy-11,4.2,0,7);c.fill();c.fillStyle=h.color;c.fillRect(-8,hy-7,3,2);c.fillRect(5,hy-8,3,2)}
    // face
    const blink=(t*1000%3800)<120;
    c.fillStyle='#fff';const ex=[5.2,-0.6];
    for(const e of ex){if(blink){c.strokeStyle='#2a1a10';c.lineWidth=1.2;c.beginPath();c.moveTo(e-2,hy+1);c.lineTo(e+2,hy+1);c.stroke();continue}
      c.fillStyle='#fff';c.beginPath();c.ellipse(e,hy+1,2.3,3.1,0,0,7);c.fill();c.fillStyle=mix(h.color,'#1a1010',.55);c.beginPath();c.ellipse(e+.5,hy+1.4,1.6,2.4,0,0,7);c.fill();c.fillStyle='#111';c.beginPath();c.arc(e+.6,hy+1.6,1,0,7);c.fill();c.fillStyle='#fff';c.beginPath();c.arc(e+1,hy,.8,0,7);c.fill()}
    c.fillStyle='rgba(255,110,110,.35)';c.beginPath();c.ellipse(7.5,hy+5,1.8,1,0,0,7);c.fill();
    c.strokeStyle='#5a2a1a';c.lineWidth=1;c.beginPath();c.arc(4,hy+6,1.4,.2,2.8);c.stroke();
    // hats & gear
    if(h.hat==='scarf'){c.fillStyle=h.color;c.beginPath();c.ellipse(0,hy-6,11.5,7,0,Math.PI,0);c.fill();c.beginPath();c.arc(-10,hy-3,3.5,0,7);c.fill();c.fillStyle=shade(h.color,-.2);c.fillRect(-11,hy-1,2.5,8)}
    else if(h.hat==='straw'){c.fillStyle='#e6c470';c.beginPath();c.ellipse(1,hy-7,17,4,0,0,7);c.fill();c.beginPath();c.ellipse(1,hy-10,9,6,0,Math.PI,0);c.fill();c.fillStyle=h.color;c.fillRect(-8,hy-10,18,2.5)}
    else if(h.hat==='goggles'){c.fillStyle='#333';c.fillRect(-9,hy-7,20,2.5);c.fillStyle='#7fd6ff';c.strokeStyle='#222';c.lineWidth=1.4;c.beginPath();c.arc(3,hy-7,3.4,0,7);c.fill();c.stroke();c.beginPath();c.arc(9,hy-7,3.2,0,7);c.fill();c.stroke()}
    else if(h.hat==='headlamp'){c.fillStyle='#222';c.fillRect(-9,hy-6,20,2.5);c.fillStyle='#ffe9a0';c.beginPath();c.arc(10,hy-5,2.6,0,7);c.fill();
      if(p.y>BASE*TS+TS){c.save();c.globalCompositeOperation='lighter';const g=c.createRadialGradient(12,hy-5,0,12,hy-5,40);g.addColorStop(0,'rgba(255,240,180,.35)');g.addColorStop(1,'rgba(255,240,180,0)');c.fillStyle=g;c.beginPath();c.moveTo(12,hy-5);c.lineTo(52,hy-25);c.lineTo(52,hy+15);c.fill();c.restore()}}
    else if(id!=='kenji'&&id!=='zaid'&&id!=='meilin'&&id!=='kai'){ /* explorer hat */
      c.fillStyle='#c9a46a';c.beginPath();c.ellipse(1,hy-7,14,3.2,0,0,7);c.fill();c.beginPath();c.ellipse(1,hy-9,8.5,5.5,0,Math.PI,0);c.fill();c.fillStyle=shade('#c9a46a',-.35);c.fillRect(-7,hy-9,16,2)}
    // front arm + tool
    const digging=D.mouse.down&&tg&&tg.ok&&D.on&&!D.paused;
    let ang=.25+sw*.5;
    if(digging){const lx=(tg.tx*TS+TS/2-p.x)*p.face,ly=tg.ty*TS+TS/2-(p.y-28);const base=Math.atan2(ly,lx);const s=p.swing;
      ang=D.tool==='pick'?base-1.3+Math.max(0,Math.sin(s*20))*1.6:D.tool==='shovel'?base-.6+Math.sin(s*17)*.5:D.tool==='trowel'?base+Math.sin(s*24)*.25:base+Math.sin(s*19)*.4}
    else if(p.climb)ang=-1.9+Math.sin(p.walk)*.5;
    c.save();c.translate(3,-28+bob);c.rotate(ang);
    c.fillStyle=h.outfit;c.beginPath();c.roundRect(0,-2.6,10,5.2,2);c.fill();c.fillStyle=h.skin;c.beginPath();c.arc(11,0,2.8,0,7);c.fill();
    c.translate(11,0);this.toolSprite(c,D.tool);
    c.restore();
    c.restore();
  },
  toolSprite(c,tool){
    c.lineCap='round';
    if(tool==='pick'){c.strokeStyle='#8a5a2b';c.lineWidth=2.6;c.beginPath();c.moveTo(-3,0);c.lineTo(17,0);c.stroke();c.fillStyle='#c9d1d8';c.strokeStyle='#4f5860';c.lineWidth=1;c.beginPath();c.moveTo(17,-11);c.quadraticCurveTo(21,0,17,11);c.lineTo(15,0);c.closePath();c.fill();c.stroke()}
    else if(tool==='shovel'){c.strokeStyle='#8a5a2b';c.lineWidth=2.4;c.beginPath();c.moveTo(-5,0);c.lineTo(14,0);c.stroke();c.fillStyle='#b8c2cc';c.strokeStyle='#55606a';c.lineWidth=1;c.beginPath();c.moveTo(13,-5);c.lineTo(22,-4);c.quadraticCurveTo(27,0,22,4);c.lineTo(13,5);c.closePath();c.fill();c.stroke()}
    else if(tool==='trowel'){c.strokeStyle='#7a3b1a';c.lineWidth=3;c.beginPath();c.moveTo(-2,0);c.lineTo(4,0);c.stroke();c.fillStyle='#e2e8ee';c.strokeStyle='#5a646e';c.lineWidth=.8;c.beginPath();c.moveTo(5,-3.5);c.lineTo(15,0);c.lineTo(5,3.5);c.closePath();c.fill();c.stroke()}
    else{c.strokeStyle='#b5562a';c.lineWidth=2.6;c.beginPath();c.moveTo(-2,0);c.lineTo(8,0);c.stroke();c.fillStyle='#c9a24a';c.fillRect(7,-2.5,3,5);c.strokeStyle='#f1e2bf';c.lineWidth=1.2;for(let k=-2;k<=2;k++){c.beginPath();c.moveTo(10,k);c.lineTo(15,k*1.6);c.stroke()}}
  }
};
