'use strict';
/* ===== UI: toasts, modals, HUD, cards, quiz, museum, exhibits ===== */
const UI={
  toast(msg,cls=''){const box=$('#toast');const d=document.createElement('div');d.className='tst '+cls;d.textContent=msg;box.appendChild(d);while(box.children.length>3)box.firstChild.remove();setTimeout(()=>{d.style.transition='opacity .5s';d.style.opacity=0;setTimeout(()=>d.remove(),500)},cls==='bad'?5200:3800)},
  modalOpen:false,onClose:null,
  modal(html,opts={}){const m=$('#modal'),b=$('#mbox');b.innerHTML=(opts.noClose?'':'<button class="mclose" data-close>✕</button>')+html;b.style.width=opts.width||'';m.classList.add('on');this.modalOpen=true;this.onClose=opts.onClose||null;Dig.paused=true;
    $$('[data-close]',b).forEach(e=>e.onclick=()=>{SFX.sfx('click');this.close()});return b},
  close(){const m=$('#modal');if(!m.classList.contains('on'))return;m.classList.remove('on');this.modalOpen=false;const f=this.onClose;this.onClose=null;Dig.paused=false;if(f)f()},
  /* ---------- HUD ---------- */
  buildHUD(){
    const h=Dig.hero,L=Dig.L;
    $('#hud').innerHTML=`
    <div class="tl"><div class="face" style="background-image:url(${imgURL('p_'+h.id)})"></div>
      <div class="stats panel"><div class="lvname">${esc(L.name)} · ${esc(L.museum)}</div>
      Score <b id="hScore">0</b> &nbsp; Time <b id="hTime">0:00</b><br>Exhibits <b id="hEx">0</b>/30 &nbsp; Crate <b id="hCrate">0</b> &nbsp; Mishaps <b id="hMis">0</b></div></div>
    <div class="tr"><canvas id="mini" width="360" height="96"></canvas>
      <div class="btns"><button class="btn small" id="bMus">🏛️ Museum <span class="kb">M</span></button><button class="btn small" id="bSave">💾 Save</button><button class="btn small" id="bMenu">☰ <span class="kb">Esc</span></button></div></div>
    <div id="tools" class="panel">${TOOLS.map((t,i)=>`<button class="tool" data-tool="${t}"><span class="k">${i+1}</span>${ICON[t]}<span class="tn">${TOOLNAME[t]}</span></button>`).join('')}
      <button class="tool" id="bSurvey" title="Survey pulse"><span class="k">Q</span>${ICON.survey}<span class="tn">Survey</span></button>
      <button class="tool" id="bLamp" title="Place lamp"><span class="k">L</span>${ICON.lamp}<span class="tn">Lamp</span></button></div>
    <div id="hint"></div><div id="toast"></div>`;
    $$('.tool[data-tool]').forEach(b=>b.onclick=()=>Game.setTool(b.dataset.tool));
    $('#bSurvey').onclick=()=>Dig.survey();$('#bLamp').onclick=()=>Dig.placeLamp();
    $('#bMus').onclick=()=>Game.openMuseum(Dig.li);$('#bSave').onclick=()=>{Game.save(true)};$('#bMenu').onclick=()=>Game.pauseMenu();
    this.mm=$('#mini').getContext('2d');this.mmImg=null;Dig.mmDirty=true;
    this.updTools();
  },
  updTools(){$$('.tool[data-tool]').forEach(b=>b.classList.toggle('sel',b.dataset.tool===Dig.tool))},
  hud(){
    const st=Dig.st;if(!st)return;
    $('#hScore').textContent=fmtN(st.score);$('#hTime').textContent=fmtTime(st.time);
    $('#hEx').textContent=st.arts.filter(a=>a.s==='x').length;$('#hCrate').textContent=st.arts.filter(a=>a.s==='f').length;$('#hMis').textContent=st.stats.mishaps;
    const sb=$('#bSurvey');const max=75*(Dig.hero.perk==='survey'?.7:1);sb.classList.toggle('cd',st.surveyCD>0);sb.style.setProperty('--p',(st.surveyCD/max*100)+'%');
    const p=Dig.p,depth=Math.max(0,Math.round((p.y/TS)-Dig.surf[clamp(Math.floor(p.x/TS),0,WW-1)]));
    $('#hint').innerHTML=depth>0?`Depth ${depth} m · <span class="kb">A</span><span class="kb">D</span> move · <span class="kb">W</span><span class="kb">S</span> climb trench walls · hold <b>mouse</b> to dig · <span class="kb">L</span> lamp`:
      (p.x<17*TS?`🏛️ Press <span class="kb">M</span> to open your museum · `:'')+`<span class="kb">A</span><span class="kb">D</span> move · <span class="kb">Space</span> jump · hold <b>mouse</b> to dig · <span class="kb">1-4</span> tools · <span class="kb">Q</span> survey`;
  },
  minimap(){
    const g=this.mm;if(!g)return;
    if(Dig.mmDirty||!this.mmImg){Dig.mmDirty=false;const im=g.createImageData(WW,WH),d=im.data,t=Dig.tiles;
      for(let i=0;i<t.length;i++){const v=t[i],o=i*4;let c;if(v===T_AIR)c=[120,150,190,40];else if(v===T_DUG)c=[240,205,140,255];else if(v===T_BED)c=[18,14,20,255];else c=[58,40,28,230];d[o]=c[0];d[o+1]=c[1];d[o+2]=c[2];d[o+3]=c[3]}
      this.mmImg=im}
    g.putImageData(this.mmImg,0,0);
    g.fillStyle='#ffd27a';for(const l of Dig.st.lamps)g.fillRect(l[0],l[1],1,1);
    g.fillStyle='#ff5a8a';g.fillRect(9,BASE-3,4,3);
    const p=Dig.p,px=Math.floor(p.x/TS),py=Math.floor((p.y-20)/TS);g.fillStyle='#fff';g.fillRect(px-1,py-1,3,3);g.fillStyle=Dig.hero.color;g.fillRect(px,py,1,1);
  },
  /* ---------- find card ---------- */
  findCard(li,i,gain,bonus){
    const A=ART(li,i);
    const b=this.modal(`<div class="artCard"><div class="artPic"><div class="rays"></div><img src="${imgURL(A.img)}" alt=""></div>
      <div style="flex:1"><div class="htitle" style="color:var(--teal)">ARTIFACT RECOVERED!</div><h2>${esc(A.name)}</h2>
      <div class="facts"><b>Date</b><span>${esc(A.date)}</span><b>Found at</b><span>${esc(A.found)}</span><b>Material</b><span>${esc(A.mat)}</span><b>Real home today</b><span>${esc(A.today)}</span></div>
      <p class="atext">${esc(A.info)}</p>
      <p style="margin-top:10px;color:var(--gold)">${gain?`+${gain} points${bonus?` (incl. +${bonus} speed bonus)`:''}`:'Re-discovered — no find points this time.'}</p>
      <p style="opacity:.8;font-size:14px;margin-top:6px">It's packed safely in your field crate. Take it to the museum's Curator's Desk <span class="kb">M</span> and answer a question to put it on display. Read carefully — the answer is in this card!</p>
      <div style="display:flex;gap:10px;margin-top:14px;flex-wrap:wrap"><button class="btn gold" data-close>Keep digging</button><button class="btn" id="goMus">🏛️ Museum now</button><button class="btn small" id="readA">🔊 Read aloud</button></div></div></div>`,{onClose:()=>SFX.hush()});
    $('#goMus',b).onclick=()=>{this.close();Game.openMuseum(li)};
    $('#readA',b).onclick=()=>SFX.say(A.name+'. '+A.info);
    SFX.sfx('sparkle',1.4);
  },
  /* ---------- quiz ---------- */
  quiz(li,a,done){
    const A=ART(li,a.i),st=Game.levelState(li);
    const opts=shuffle([{t:A.right,ok:true},...A.wrong.map(w=>({t:w,ok:false}))]);
    const priya=Game.hero().perk==='quiz'&&st.priya>0;
    const b=this.modal(`<div class="artCard"><div class="artPic" style="width:280px;min-height:280px"><div class="rays"></div><img src="${imgURL(A.img)}" alt=""></div>
      <div style="flex:1"><div class="htitle" style="color:var(--teal)">CURATOR'S QUESTION</div><h2>${esc(A.name)}</h2>
      <div class="quizQ">${esc(A.q)}</div><div class="ans">${opts.map((o,k)=>`<button data-k="${k}"><b>${'ABCD'[k]}</b>${esc(o.t)}</button>`).join('')}</div>
      <div id="qRes" style="margin-top:14px;min-height:30px"></div>
      ${priya?`<button class="btn small" id="priya" style="margin-top:8px">📜 Priya's insight: remove two wrong answers (${st.priya} left)</button>`:''}</div></div>`,{onClose:()=>{document.onkeydown=null}});
    let answered=false;
    const pick=k=>{if(answered)return;answered=true;const o=opts[k];const btns=$$('.ans button',b);
      btns.forEach((x,j)=>{if(opts[j].ok)x.classList.add('right');x.style.pointerEvents='none'});
      if(o.ok){btns[k].classList.add('right');SFX.sfx('correct');setTimeout(()=>SFX.sfx('place'),400);
        const r=Game.answer(li,a,true);
        $('#qRes',b).innerHTML=`<div class="tst good" style="animation:none">✔ Correct! +${r} points. The ${esc(A.name)} is now an exhibit in ${esc(LEVELS[li].museum)}.</div><button class="btn gold" style="margin-top:10px" id="qOk">See it on display</button>`;
      }else{btns[k].classList.add('wrongA');SFX.sfx('wrong');setTimeout(()=>SFX.sfx('bury'),600);
        Game.answer(li,a,false);
        $('#qRes',b).innerHTML=`<div class="tst bad" style="animation:none">✘ Not quite — the answer was “${esc(A.right)}”. The curator sends it back to the field… it has been reburied somewhere random in the dig site. Find it again! (−100)</div><button class="btn" style="margin-top:10px" id="qOk">Back to the desk</button>`;}
      $('#qOk',b).onclick=()=>{this.close();done&&done(o.ok)};
      const pb=$('#priya',b);if(pb)pb.remove();
    };
    $$('.ans button',b).forEach(x=>x.onclick=()=>pick(+x.dataset.k));
    document.onkeydown=e=>{const k='1234'.indexOf(e.key)>=0?'1234'.indexOf(e.key):'abcd'.indexOf(e.key.toLowerCase());if(k>=0&&!$$('.ans button',b)[k].classList.contains('gone'))pick(k)};
    const pb=$('#priya',b);if(pb)pb.onclick=()=>{st.priya--;let n=0;opts.forEach((o,j)=>{if(!o.ok&&n<2){n++;$$('.ans button',b)[j].classList.add('gone')}});pb.remove();SFX.sfx('sparkle',1.2);Game.save()};
    this.curQuiz={opts,pick};
  },
  /* ---------- exhibit viewer ---------- */
  exhibit(li,i){
    const A=ART(li,i);
    const b=this.modal(`<div class="exView"><div class="exStage" id="exS"><img id="exI" src="${imgURL(A.img)}" alt="" draggable="false"><div class="tip">drag to turn · scroll to zoom</div></div>
      <div style="flex:1;min-width:260px"><div class="htitle" style="color:var(--teal)">EXHIBIT · CASE ${String(i+1).padStart(2,'0')}</div><h2>${esc(A.name)}</h2>
      <div class="facts"><b>Date</b><span>${esc(A.date)}</span><b>Found at</b><span>${esc(A.found)}</span><b>Material</b><span>${esc(A.mat)}</span><b>Real home today</b><span>${esc(A.today)}</span></div>
      <p class="atext">${esc(A.info)}</p><div style="display:flex;gap:10px;margin-top:14px"><button class="btn small" id="readA">🔊 Read aloud</button><button class="btn small" data-close>Close</button></div>
      <p style="opacity:.6;font-size:12px;margin-top:10px">Illustration is an artistic rendering of the real artifact.</p></div></div>`,{onClose:()=>{SFX.hush();cancelAnimationFrame(this.exRAF)}});
    $('#readA',b).onclick=()=>SFX.say(A.name+'. '+A.info);
    const S=$('#exS',b),I=$('#exI',b);let rx=0,ry=0,zoom=1,drag=null,idle=0;
    S.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,rx,ry};S.setPointerCapture(e.pointerId);S.style.cursor='grabbing'};
    S.onpointermove=e=>{if(!drag)return;ry=drag.ry+(e.clientX-drag.x)*.5;rx=clamp(drag.rx-(e.clientY-drag.y)*.4,-45,45);idle=0};
    S.onpointerup=()=>{drag=null;S.style.cursor='grab'};
    S.onwheel=e=>{e.preventDefault();zoom=clamp(zoom-e.deltaY*.001,.6,2.2)};
    const loop=()=>{idle+=.016;if(!drag&&idle>1.5){ry+=(Math.sin(performance.now()/1400)*18-ry)*.03;rx+=(0-rx)*.05}
      const sh=Math.cos(ry*Math.PI/180);I.style.transform=`scale(${zoom}) rotateX(${rx}deg) rotateY(${ry}deg)`;I.style.filter=`drop-shadow(${-ry*.3}px ${20+rx*.2}px 26px rgba(0,0,0,.75)) brightness(${.85+.25*Math.abs(sh)})`;
      this.exRAF=requestAnimationFrame(loop)};loop();
    SFX.sfx('page');
  }
};
/* real museums for the Golden Atlas */
const MUSEUMS=[
['British Museum','London, UK',51.519,-0.127,/British Museum/],['Louvre','Paris, France',48.861,2.336,/Louvre/],['Penn Museum','Philadelphia, USA',39.949,-75.191,/Penn Museum/],
['Iraq Museum','Baghdad, Iraq',33.329,44.385,/Iraq Museum/],['Metropolitan Museum of Art','New York, USA',40.779,-73.963,/Metropolitan|\bMet\b/],['ISAC Museum','Chicago, USA',41.789,-87.597,/ISAC|Oriental Institute/],
['Museum Island (Pergamon & Neues Museum)','Berlin, Germany',52.521,13.397,/Berlin|Pergamon|Neues/],['Ashmolean & Bodleian','Oxford, UK',51.755,-1.257,/Ashmolean|Bodleian|Oxford/],['Columbia University','New York, USA',40.807,-73.962,/Columbia/],
['Egyptian Museum','Cairo, Egypt',30.047,31.233,/Egyptian Museum/],['Grand Egyptian Museum','Giza, Egypt',29.994,31.118,/Grand Egyptian/],['Museum of Fine Arts','Boston, USA',42.339,-71.094,/Fine Arts, Boston|MFA/],
['Antonino Salinas Museum','Palermo, Italy',38.12,13.361,/Palermo|Salinas/],['New York Academy of Medicine','New York, USA',40.794,-73.95,/Academy of Medicine/],
['National Museum & Rashtrapati Bhavan','New Delhi, India',28.611,77.219,/New Delhi|Rashtrapati/],['National Museum of Pakistan','Karachi, Pakistan',24.861,67.023,/Karachi/],['Harappa Museum','Harappa, Pakistan',30.63,72.86,/Harappa Museum/],
['Sarnath Museum','Sarnath, India',25.38,83.02,/Sarnath Museum/],['Indian Museum','Kolkata, India',22.558,88.351,/Kolkata/],['Patna Museum','Patna, India',25.61,85.13,/Patna/],['Tokyo National Museum','Tokyo, Japan',35.719,139.776,/Tokyo/],
['Puducherry Museum','Puducherry, India',11.93,79.83,/Puducherry|Pondicherry/],['Qutb complex','Delhi, India',28.524,77.185,/Qutb/],['Government Museum','Mathura, India',27.49,77.67,/Mathura/],['Bhandarkar Institute','Pune, India',18.52,73.83,/Pune/],
['Mumbai','Mumbai, India',18.93,72.83,/Mumbai/],['Lothal site museum','Lothal, India',22.52,72.25,/Lothal/],
['National Museum of China & Palace Museum','Beijing, China',39.905,116.401,/National Museum of China|Palace Museum|Beijing/],['Emperor Qinshihuang’s Mausoleum Site Museum','Xi’an, China',34.385,109.273,/Mausoleum Site|Xi.an/],
['Sanxingdui Museum','Guanghan, China',31.0,104.2,/Sanxingdui Museum/],['Zhejiang & Liangzhu Museums','Hangzhou, China',30.27,120.15,/Liangzhu|Zhejiang/],['Hebei Museum','Shijiazhuang, China',38.04,114.51,/Hebei/],
['Gansu Provincial Museum','Lanzhou, China',36.06,103.83,/Gansu/],['Hubei Provincial Museum','Wuhan, China',30.56,114.36,/Hubei/],['Hunan Museum','Changsha, China',28.21,112.99,/Hunan/],['Royal Ontario Museum','Toronto, Canada',43.668,-79.395,/Royal Ontario/],
['Baoji Bronze Ware Museum','Baoji, China',34.36,107.24,/Baoji/],['Xinjiang Museum','Ürümqi, China',43.82,87.6,/Xinjiang/],['Henan Museum','Zhengzhou, China',34.78,113.66,/Henan/],['Erlitou site museum','Yanshi, China',34.69,112.69,/Erlitou/],['Yinxu Museum','Anyang, China',36.12,114.31,/Yinxu|Anyang/],
['National Archaeological Museum','Athens, Greece',37.989,23.732,/National Archaeological Museum/],['Acropolis Museum','Athens, Greece',37.968,23.728,/Acropolis Museum/],['Ancient Agora Museum','Athens, Greece',37.975,23.722,/Agora/],
['Heraklion Archaeological Museum','Crete, Greece',35.339,25.137,/Heraklion/],['Delphi Archaeological Museum','Delphi, Greece',38.48,22.5,/Delphi/],['Vatican Museums','Vatican City',41.906,12.454,/Vatican/],['Villa Giulia','Rome, Italy',41.918,12.477,/Villa Giulia/],
['Olympia Archaeological Museum','Olympia, Greece',37.64,21.63,/Olympia/],['Museum of the Royal Tombs of Aigai','Vergina, Greece',40.48,22.32,/Aigai|Vergina/],['Musée du Pays Châtillonnais','Châtillon-sur-Seine, France',47.86,4.57,/Châtillon/]
];
