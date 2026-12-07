'use strict';
/* ===== Game flow: screens, saves, museum, cutscenes, input, loop ===== */
const TI=n=>`<img src="${imgURL('tool_'+n)}" alt="" style="width:160px;height:160px;object-fit:contain;filter:drop-shadow(0 10px 18px rgba(0,0,0,.6))">`;
const Game={
  slot:null,prof:null,scr:'boot',lastT:0,
  hero(){return heroById(this.prof?this.prof.hero:'amara')},
  levelState(li){const id=LEVELS[li].id;if(!this.prof.levels[id])this.prof.levels[id]=Dig.newLevelState(li);return this.prof.levels[id]},
  show(id){
    $$('.screen').forEach(s=>s.classList.remove('on'));
    const el=$('#'+id);if(el)el.classList.add('on');
    this.scr=id;Dig.on=id==='dig';$('#hud').classList.toggle('on',id==='dig');$('#game').style.display=id==='dig'?'block':'none';
    if(id!=='dig'){Dig.mouse.down=false;SFX.setMuffle(20000)}
    this.titleFx(id==='title');
  },
  music(n){try{if(SFX.current!==n)SFX.play(n)}catch(e){}},
  /* ---------- boot & title ---------- */
  boot(){
    this.show('boot');
    $('#boot').onclick=()=>{SFX.init();SFX.sfx('promo');this.title()};
  },
  title(){
    const t=$('#title');
    t.innerHTML=`<div class="kenburns" style="background-image:url(${imgURL('title')})"></div><canvas id="fxc"></canvas><div class="vign"></div>
    <div class="logo"><div class="logoTxt" data-t="Har-Bur Archaeologist">Har-Bur Archaeologist</div><div class="logoSub">DIG · DISCOVER · DISPLAY</div></div>
    <div class="menu"><button class="btn gold" id="tPlay">⛏️ Play</button><button class="btn" id="tHow">How to Dig</button><button class="btn" id="tHS">🏆 High Scores</button><button class="btn" id="tSet">⚙️ Settings</button></div>
    <div class="credit">A Har-Bur Archaeological Society adventure · all art, music & sound in one file</div>`;
    this.show('title');this.music('harbur');
    $('#tPlay').onclick=()=>{SFX.sfx('click');this.slots()};
    $('#tHow').onclick=()=>{SFX.sfx('click');this.tutorial()};
    $('#tHS').onclick=()=>{SFX.sfx('click');this.scores(null,()=>this.title())};
    $('#tSet').onclick=()=>{SFX.sfx('click');this.settings()};
    $$('#title .btn').forEach(b=>b.onmouseenter=()=>SFX.sfx('hover'));
  },
  titleFx(on){
    cancelAnimationFrame(this.tfx);if(!on)return;
    const cv=$('#fxc');if(!cv)return;const g=cv.getContext('2d');const ps=[];
    const loop=()=>{if(cv.width!==innerWidth){cv.width=innerWidth;cv.height=innerHeight}
      while(ps.length<90)ps.push({x:Math.random()*cv.width,y:cv.height+10,v:10+Math.random()*30,s:.5+Math.random()*2.5,a:Math.random()*6,l:0});
      g.clearRect(0,0,cv.width,cv.height);g.globalCompositeOperation='lighter';
      for(const p of ps){p.y-=p.v/60;p.a+=.02;p.x+=Math.sin(p.a)*.4;p.l+=1/60;const al=Math.min(1,p.l)*Math.min(1,p.y/cv.height*1.5);g.fillStyle=`rgba(255,${200+p.s*20|0},130,${al*.7})`;g.beginPath();g.arc(p.x,p.y,p.s,0,7);g.fill()}
      for(let i=ps.length-1;i>=0;i--)if(ps[i].y<-10)ps.splice(i,1);
      this.tfx=requestAnimationFrame(loop)};loop();
  },
  settings(){
    const S=SFX.S;
    const b=UI.modal(`<h2>Settings</h2><div class="settings">
      <label>Master <input type="range" min="0" max="1" step=".05" value="${S.master}" data-k="master"></label>
      <label>Music <input type="range" min="0" max="1" step=".05" value="${S.music}" data-k="music"></label>
      <label>Sound FX <input type="range" min="0" max="1" step=".05" value="${S.sfx}" data-k="sfx"></label>
      <label><input type="checkbox" id="muteC" ${S.muted?'checked':''}> Mute everything (<span class="kb">N</span>)</label></div>
      <p style="opacity:.7;font-size:14px">Saves are stored in this browser (3 expedition slots). Games autosave every 20 seconds and after every find.</p>`,{width:'520px'});
    $$('input[type=range]',b).forEach(r=>r.oninput=()=>{SFX.setVol(r.dataset.k,+r.value)});
    $('#muteC',b).onchange=()=>SFX.toggleMute();
  },
  /* ---------- slots ---------- */
  slots(){
    const el=$('#slots');
    const card=i=>{const d=Store.slot(i);
      if(!d)return`<div class="slot panel" data-i="${i}"><div class="htitle">EXPEDITION ${i+1}</div><div class="empty">+</div><div class="hname" style="font-size:22px">New Expedition</div><div class="hfrom">Choose an archaeologist</div></div>`;
      const h=heroById(d.hero),ex=LEVELS.reduce((n,l)=>n+((d.levels[l.id]||{arts:[]}).arts.filter(a=>a.s==='x').length),0);
      return`<div class="slot panel" data-i="${i}"><div class="htitle">EXPEDITION ${i+1}</div><div class="por" style="background-image:url(${imgURL('p_'+h.id)})"></div><div class="hname" style="font-size:22px">${esc(h.name)}</div>
      <div class="deedRow">${LEVELS.map(l=>`<i class="${d.deeds[l.id]?'on':''}" title="${esc(l.museum)}"></i>`).join('')}</div><div class="hfrom">${ex}/150 exhibits${d.golden?' · 🗝️ Golden Key':''}</div>
      <div class="hfrom" style="font-size:12px">Saved ${new Date(d.updated).toLocaleString()}</div><button class="btn small" data-del="${i}">Delete</button></div>`};
    el.innerHTML=`<div class="bgimg" style="background-image:url(${imgURL('map')})"></div><div class="bgdim"></div><button class="btn small backBtn" id="sBack">← Title</button>
      <div class="page"><h1>Choose an Expedition</h1><div class="slots">${[0,1,2].map(card).join('')}</div></div>`;
    this.show('slots');this.music('map');
    $('#sBack').onclick=()=>{SFX.sfx('click');this.title()};
    $$('.slot',el).forEach(s=>s.onclick=e=>{if(e.target.dataset.del!==undefined)return;SFX.sfx('click');const i=+s.dataset.i;const d=Store.slot(i);this.slot=i;if(d){this.prof=d;this.levels()}else this.heroes()});
    $$('[data-del]',el).forEach(b=>b.onclick=()=>{const i=+b.dataset.del;const h=UI.modal(`<h2>Delete Expedition ${i+1}?</h2><p>This erases its progress and deeds forever.</p><div style="display:flex;gap:10px;margin-top:16px"><button class="btn" data-close>Keep it</button><button class="btn gold" id="yDel">Delete</button></div>`,{width:'460px'});$('#yDel',h).onclick=()=>{Store.delSlot(i);UI.close();this.slots()}});
  },
  /* ---------- hero select ---------- */
  heroes(){
    const el=$('#heroes');let sel=HEROES[0].id;
    el.innerHTML=`<div class="bgimg" style="background-image:url(${imgURL('map')})"></div><div class="bgdim"></div><button class="btn small backBtn" id="hBack">← Back</button>
      <div class="page"><h1>Choose Your Archaeologist</h1><div class="wrap"><div class="grid">${HEROES.map(h=>`<div class="hcard" data-id="${h.id}" style="background-image:url(${imgURL('p_'+h.id)})"><span>${esc(h.name)}</span></div>`).join('')}</div>
      <div class="detail panel" id="hDet"></div></div></div>`;
    const det=()=>{const h=heroById(sel);$$('.hcard',el).forEach(c=>c.classList.toggle('sel',c.dataset.id===sel));
      $('#hDet').innerHTML=`<div class="big" style="background-image:url(${imgURL('p_'+h.id)})"></div><div class="txt"><div class="htitle" style="color:${h.color}">${esc(h.title.toUpperCase())}</div><div class="hname">${esc(h.name)}</div><div class="hfrom">📍 ${esc(h.from)}</div><p class="hstory">${esc(h.story)}</p><div class="hperk">⭐ <b>Field talent:</b> ${esc(h.perkText)}</div><button class="btn gold" id="hGo" style="margin-top:auto">Begin Expedition with ${esc(h.name.split(' ')[0])}</button></div>`;
      $('#hGo').onclick=()=>{SFX.sfx('stamp');this.prof=newProfile(sel);this.save();this.levels()}};
    this.show('heroes');det();
    $$('.hcard',el).forEach(c=>{c.onclick=()=>{sel=c.dataset.id;SFX.sfx('click');det()};c.onmouseenter=()=>SFX.sfx('hover')});
    $('#hBack').onclick=()=>{SFX.sfx('click');this.slots()};
  },
  /* ---------- level select & codes ---------- */
  levels(flash){
    const el=$('#levels'),P=this.prof,h=this.hero();
    const lock=`<svg class="lock" viewBox="0 0 48 48"><rect x="10" y="21" width="28" height="22" rx="4" fill="#8a7a66"/><path d="M16 21v-6a8 8 0 0 1 16 0v6" stroke="#8a7a66" stroke-width="4" fill="none"/><circle cx="24" cy="31" r="3" fill="#2a1d12"/></svg>`;
    el.innerHTML=`<div class="bgimg" style="background-image:url(${imgURL('map')})"></div><div class="bgdim"></div><button class="btn small backBtn" id="lBack">← Expeditions</button>
    <div class="page"><h1>The Dig Sites</h1><div style="display:flex;gap:12px;align-items:center;margin-top:6px"><div class="face" style="width:44px;height:44px;border-radius:50%;background:url(${imgURL('p_'+h.id)}) center 15%/cover;border:2px solid var(--gold)"></div><span style="font-size:18px">${esc(h.name)} · ${esc(h.title)}</span>
      <div class="deedRow">${LEVELS.map(l=>`<i class="${P.deeds[l.id]?'on':''}"></i>`).join('')}</div></div>
    <div class="list">${LEVELS.map((l,i)=>{const un=P.unlocked[l.id],st=P.levels[l.id],ex=st?st.arts.filter(a=>a.s==='x').length:0;
      return`<div class="lv panel ${un?'':'locked'} ${flash===l.id?'unlocking':''}" data-li="${i}"><div class="num">${'I II III IV V'.split(' ')[i]}</div><div class="thumb" style="background-image:url(${imgURL(l.bg)})"></div>
      <div class="info"><div class="nm">${esc(l.name)}</div><div class="sb">${esc(l.sub)} · ${esc(l.era)}</div><div class="pr">${un?(P.deeds[l.id]?`🏛️ Deed earned: ${esc(l.museum)} · ${fmtN(P.deeds[l.id].score)} pts`:st?`${ex}/30 exhibits · ${fmtTime(st.time)} dug`:`Site: ${esc(l.site)}`):'🔒 Locked — enter this site’s code below'}</div></div>
      ${un?`<button class="btn small" data-dig="${i}">${this.cheatOn?'⛏️ Visit site':st&&!st.done?'⛏️ Continue':st&&st.done?'⛏️ New dig':'⛏️ Dig'}</button>${st?`<button class="btn small" data-mus="${i}">🏛️ Museum</button>`:''}`:lock}
      ${P.deeds[l.id]?'<div class="ribbon">DEED</div>':''}</div>`}).join('')}</div>
    <div class="codeBox panel" id="codeBox"><span style="font-size:17px">🔑 Unlock code:</span><input id="code" maxlength="12" autocomplete="off" spellcheck="false" placeholder="?????"><button class="btn small gold" id="codeGo">Unlock</button></div>
    <div style="display:flex;gap:10px;margin-top:14px;flex-wrap:wrap;justify-content:center">${P.golden?'<button class="btn gold" id="lWorld">🗝️ Hall of All Museums</button>':''}<button class="btn small" id="lHS">🏆 High Scores</button><button class="btn small" id="lHow">How to Dig</button><button class="btn small" id="lSet">⚙️ Settings</button></div></div>`;
    this.show('levels');this.music('map');
    $('#lBack').onclick=()=>{SFX.sfx('click');if(this.cheatOn){UI.toastScreen('Type "museum" to leave Curator mode first.');return}this.slots()};
    $('#codeGo').onclick=()=>this.tryCode($('#code').value);
    $('#code').onkeydown=e=>{e.stopPropagation();if(e.key==='Enter')this.tryCode($('#code').value)};
    $$('[data-dig]',el).forEach(b=>b.onclick=()=>{SFX.sfx('click');const li=+b.dataset.dig,st=P.levels[LEVELS[li].id];
      if(st&&st.done&&!this.cheatOn){const m=UI.modal(`<h2>Start a fresh dig?</h2><p>You already earned the deed to ${esc(LEVELS[li].museum)}. A new dig re-buries all 30 artifacts in a brand-new site so you can chase a higher score. Your deed stays yours.</p><div style="display:flex;gap:10px;margin-top:16px"><button class="btn" data-close>Cancel</button><button class="btn gold" id="yNew">New dig</button></div>`,{width:'520px'});$('#yNew',m).onclick=()=>{UI.close();P.levels[LEVELS[li].id]=Dig.newLevelState(li);this.enterLevel(li)}}
      else this.enterLevel(li)});
    $$('[data-mus]',el).forEach(b=>b.onclick=()=>{SFX.sfx('click');this.openMuseum(+b.dataset.mus,'levels')});
    $$('.lv.locked',el).forEach(c=>c.onclick=()=>{$('#code').focus();SFX.sfx('deny')});
    if($('#lWorld'))$('#lWorld').onclick=()=>this.worldHall();
    $('#lHS').onclick=()=>this.scores(null,()=>this.levels());$('#lHow').onclick=()=>this.tutorial();$('#lSet').onclick=()=>this.settings();
    if(flash)setTimeout(()=>{const c=$(`.lv[data-li="${LVIDX[flash]}"]`);c&&c.scrollIntoView({block:'center',behavior:'smooth'})},50);
  },
  tryCode(raw){
    const code=String(raw||'').trim().toLowerCase();const P=this.prof;
    const l=LEVELS.find(l=>l.code&&l.code===code);
    if(!l){SFX.sfx('deny');const b=$('#codeBox');if(b){b.classList.remove('shake');void b.offsetWidth;b.classList.add('shake')}UI.toastScreen('That code doesn’t open any dig site.');return false}
    if(P.unlocked[l.id]){SFX.sfx('click');UI.toastScreen(`${l.name} is already unlocked!`);return true}
    P.unlocked[l.id]=true;this.save();SFX.sfx('unlock');setTimeout(()=>SFX.sfx('sparkle',1.6),300);this.levels(l.id);UI.toastScreen(`🔓 ${l.name} unlocked! Welcome to ${l.site}.`,'good');return true;
  },
  /* ---------- dig ---------- */
  enterLevel(li){
    const st=this.levelState(li);
    Dig.load(li,st,this.hero());
    this.prof.cur=LEVELS[li].id;
    UI.buildHUD();this.show('dig');this.music(LEVELS[li].music);
    const L=LEVELS[li];const card=document.createElement('div');card.className='lvCard';card.innerHTML=`<div class="a">${esc(L.site.toUpperCase())}</div><div class="b">${esc(L.name)}</div><div class="c">${esc(L.sub)} · ${st.arts.filter(a=>a.s==='x').length}/30 exhibits</div>`;
    $('#stage').appendChild(card);setTimeout(()=>card.remove(),4100);
    SFX.sfx('whoosh');
    this.save();
    if(!this.prof.seenTut){setTimeout(()=>{this.tutorial(()=>{this.prof.seenTut=true;this.save()})},1200)}
  },
  setTool(t){if(!TOOLS.includes(t))return;Dig.tool=t;Dig.dig.prog=0;SFX.sfx('click');UI.updTools()},
  autosave(){this.saveSoon=true},
  save(manual){
    if(this.cheatOn){if(manual){SFX.sfx('deny');(this.scr==='dig'?UI.toast:UI.toastScreen).call(UI,'Curator mode is on — saving is switched off.','bad')}return false}
    if(this.slot===null||!this.prof)return false;
    if(Dig.st&&Dig.tiles&&this.prof.levels[Dig.L.id]===Dig.st){Dig.st.tiles=rleEnc(Dig.tiles);Dig.st.px=Dig.p.x;Dig.st.py=Dig.p.y}
    const ok=Store.saveSlot(this.slot,this.prof);
    if(manual){SFX.sfx(ok?'save':'deny');(this.scr==='dig'?UI.toast:UI.toastScreen).call(UI,ok?'💾 Expedition saved.':'Could not save (browser storage full or blocked).',ok?'good':'bad')}
    return ok;
  },
  pauseMenu(){
    if(UI.modalOpen)return;
    const b=UI.modal(`<h2>Paused</h2><div style="display:flex;flex-direction:column;gap:10px;margin-top:10px;width:320px">
      <button class="btn gold" data-close>Resume</button><button class="btn" id="pSave">💾 Save game</button><button class="btn" id="pHow">How to dig</button><button class="btn" id="pSet">⚙️ Settings</button><button class="btn" id="pSurf">⤴ Return to surface camp</button><button class="btn" id="pQuit">Save & quit to dig sites</button></div>`,{width:'380px'});
    $('#pSave',b).onclick=()=>this.save(true);
    $('#pHow',b).onclick=()=>{UI.close();this.tutorial()};
    $('#pSet',b).onclick=()=>{UI.close();this.settings()};
    $('#pSurf',b).onclick=()=>{UI.close();Dig.p.x=20*TS;Dig.p.y=BASE*TS;Dig.toSurface();Dig.cam.x=Dig.p.x;Dig.cam.y=Dig.p.y;SFX.sfx('whoosh')};
    $('#pQuit',b).onclick=()=>{this.save();UI.close();this.levels()};
  },
  tutorial(after){
    const steps=[
      [TI('shovel'),'Welcome, Archaeologist!',`<p>Thirty real treasures lie hidden somewhere in this <b>huge</b> dig site — under sand, mud-brick ruins and solid rock.</p><p>Move with <span class="kb">A</span><span class="kb">D</span>, jump with <span class="kb">Space</span>. In any trench you've dug you can climb the walls with <span class="kb">W</span><span class="kb">S</span>.</p>`],
      [TI('pick'),'Four tools, four jobs',`<p><span class="kb">1</span> <b>Pickaxe</b> — fast, the only tool that breaks rock. Its vibration cracks anything fragile in the tiles right beside the strike!</p><p><span class="kb">2</span> <b>Shovel</b> — moves loose soil quickly. <span class="kb">3</span> <b>Trowel</b> — slow and gentle. <span class="kb">4</span> <b>Brush</b> — for lifting finds. <b>Hold the mouse</b> on a tile next to open space to dig it.</p>`],
      [TI('loupe'),'Read the soil',`<p>There is no map and no detector — just you and the earth. Study every freshly exposed face: a <b>tiny fleck of red pottery, black charcoal or pale bone</b> right on the face can mean an artifact is buried in the very next block. But nature leaves similar specks everywhere, so look for flecks that <b>cluster</b>.</p><p>When you step or aim within a few blocks of a buried find, a soft chime sounds and an <b>amber warning</b> pulses on the screen: switch to the <b>Trowel (3)</b> or <b>Brush (4)</b> before you strike. It will not tell you which way the artifact lies, only that one is close. A faint ring may also sound when your tool hits the tile beside one. Finding all 30 still takes patience and a lot of digging!</p>`],
      [TI('trowel'),'The gentle technique',`<p>1) When you see signs, <b>switch to the Trowel</b> and scrape toward them. 2) The trowel <b>exposes</b> an artifact when it reaches it. 3) Then <b>Brush</b> it free.</p><p>⚠️ Hitting an artifact with the shovel, or swinging the pickaxe right beside it, <b>CRACKS</b> it loose — it slips away and is re-buried somewhere else in the site.</p>`],
      [TI('lamp'),'Light',`<p>It gets dark underground. Your lantern lights the way; press <span class="kb">L</span> to hang lamps so you can find your way back through your tunnels. Stand by a lamp and press <span class="kb">L</span> again to take it down.</p>`],
      [TI('crate'),'The museum',`<p>Press <span class="kb">M</span> any time to visit your museum. At the <b>Curator's Desk</b> answer a question about each find — the answer is on its info card.</p><p>✔ Right: it becomes an exhibit you can turn and read. ✘ Wrong: it's re-buried at random and must be found again! Display all 30 to earn the museum's <b>deed</b>. Faster finds and right answers score more.</p>`]];
    let k=0;
    const draw=()=>{const s=steps[k];const b=UI.modal(`<div class="tutStep"><div class="ico">${s[0]}</div><div><h2>${s[1]}</h2>${s[2]}</div></div>
      <div class="dots">${steps.map((_,j)=>`<i class="${j===k?'on':''}"></i>`).join('')}</div>
      <div style="display:flex;justify-content:space-between;margin-top:14px"><button class="btn small" id="tPrev" ${k?'':'disabled'}>← Back</button><button class="btn ${k===steps.length-1?'gold':''}" id="tNext">${k===steps.length-1?'Start digging!':'Next →'}</button></div>`,{width:'760px',onClose:()=>{after&&after()}});
      $('#tPrev',b).onclick=()=>{k--;SFX.sfx('page');UI.onClose=null;draw()};
      $('#tNext',b).onclick=()=>{SFX.sfx('page');if(k===steps.length-1){UI.close()}else{k++;UI.onClose=null;draw()}}};
    draw();
  },
  /* ---------- museum ---------- */
  openMuseum(li,from){
    const L=LEVELS[li],st=this.levelState(li);
    if(Dig.L!==L||Dig.st!==st)Dig.load(li,st,this.hero());
    if(this.scr==='dig')this.save();
    this.musFrom=from||(this.scr==='dig'?'dig':this.scr==='world'?'world':'levels');
    const el=$('#museum');const ro=this.musFrom==='world';
    const n=st.arts.filter(a=>a.s==='x').length,cr=st.arts.filter(a=>a.s==='f').length;
    el.innerHTML=`<div class="mbg" id="mbg" style="background-image:url(${imgURL(L.mus)})"></div><div class="bgdim" style="background:linear-gradient(180deg,rgba(0,0,0,.25),rgba(0,0,0,.15) 50%,rgba(0,0,0,.7))"></div>
      <div class="top"><div class="mname">${esc(L.museum)}</div><span style="font-size:18px">Exhibits <b style="color:var(--gold)">${n}/30</b></span>
      ${ro?'':`<button class="btn gold small" id="mDesk">🧑‍🏫 Curator's Desk (${cr})</button>`}${this.prof.deeds[L.id]?'<button class="btn gold small" id="mDeed">📜 See deed!</button>':''}${L.id==='greece'&&this.prof.golden?'<button class="btn gold small" id="mKey">🗝️ Golden Key</button>':''}<button class="btn small" id="mBack">${this.musFrom==='dig'?'⛏️ Back to dig':'← Back'}</button></div>
      <div id="hall">${L.arts.map((_,i)=>{const a=st.arts.find(x=>x.i===i),on=a&&a.s==='x';const A=ART(li,i);
        return`<div class="case ${on?'full':''}" data-i="${i}"><div class="spot"></div><div class="glass">${on?`<img src="${imgURL(A.img)}" alt="" style="animation-delay:${-(i%7)*.6}s">`:'<div class="q">?</div>'}</div><div class="ped">${on?esc(A.name):'Case '+String(i+1).padStart(2,'0')}</div></div>`}).join('')}</div>`;
    this.show('museum');this.music(L.museumMusic);
    $('#mBack').onclick=()=>{SFX.sfx('click');if(this.musFrom==='dig'){this.show('dig');this.music(L.music)}else if(this.musFrom==='world')this.worldHall();else this.levels()};
    if($('#mDesk'))$('#mDesk').onclick=()=>{SFX.sfx('click');this.desk(li)};
    if($('#mDeed'))$('#mDeed').onclick=()=>{SFX.sfx('click');this.replay={li,from:this.musFrom};this.victory(li,true)};
    if($('#mKey'))$('#mKey').onclick=()=>{SFX.sfx('click');this.replay={li,from:this.musFrom};this.goldenKey(true)};
    $$('.case.full',el).forEach(c=>c.onclick=()=>UI.exhibit(li,+c.dataset.i));
    $$('.case:not(.full)',el).forEach(c=>c.onclick=()=>{SFX.sfx('deny');UI.toastScreen('This case is waiting for an artifact. Dig it up and identify it at the Curator’s Desk!')});
    const hall=$('#hall'),bg=$('#mbg');
    el.onmousemove=e=>{const x=e.clientX/innerWidth-.5,y=e.clientY/innerHeight-.5;bg.style.transform=`translate(${-x*24}px,${-y*14}px) scale(1.04)`};
    hall.onwheel=e=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){hall.scrollLeft+=e.deltaY;e.preventDefault()}};
    if(!ro&&cr>0&&this.musFrom==='dig')setTimeout(()=>{if(this.scr==='museum'&&!UI.modalOpen)this.desk(li)},500);
  },
  desk(li){
    const st=this.levelState(li),L=LEVELS[li];
    const items=st.arts.filter(a=>a.s==='f');
    const b=UI.modal(`<h2>🧑‍🏫 The Curator's Desk</h2><p style="opacity:.85;margin-bottom:12px">${items.length?'Choose a find from your field crate. Answer the curator’s question correctly to put it on display in '+esc(L.museum)+'.':'Your field crate is empty. Head back to the dig site and find more treasures!'}</p>
      <div class="crate">${items.map(a=>{const A=ART(li,a.i);return`<div class="it" data-i="${a.i}"><img src="${imgURL(A.img)}" alt=""><span>${esc(A.name)}</span></div>`}).join('')}</div>
      <p style="margin-top:12px;opacity:.7;font-size:14px">Exhibits: ${st.arts.filter(a=>a.s==='x').length}/30 · Still buried: ${st.arts.filter(a=>a.s==='b'||a.s==='e').length}</p>`,{width:'900px'});
    $$('.it',b).forEach(it=>it.onclick=()=>{SFX.sfx('click');const a=st.arts.find(x=>x.i===+it.dataset.i);UI.close();
      UI.quiz(li,a,ok=>{if(this.victoryPending){this.victoryPending=false;this.victory(li);return}this.openMuseum(li,this.musFrom);if(ok){const c=$(`.case[data-i="${a.i}"]`);if(c){c.classList.add('new');c.scrollIntoView({inline:'center',behavior:'smooth'})}}else if(st.arts.some(x=>x.s==='f'))setTimeout(()=>this.desk(li),300)})});
  },
  answer(li,a,ok){
    const st=this.levelState(li);
    if(ok){a.s='x';a.ex=Date.now();st.stats.correct++;st.score+=500;
      if(st.arts.filter(x=>x.s==='x').length===30)this.victoryPending=true;
      this.save();return 500}
    st.stats.wrong++;st.score=Math.max(0,st.score-100);
    if(Dig.st!==st)Dig.load(li,st,this.hero());
    Dig.rehide(a);this.save();return -100;
  },
  /* ---------- victory & deed ---------- */
  /* replay=true: re-watch the deed cutscene from the museum. Reads the stored deed; never changes score, deeds or saves, and skips initials. */
  victory(li,replay){
    const L=LEVELS[li],st=this.levelState(li),h=this.hero(),P=this.prof;
    let final,tb=0,acc=0;
    if(replay){final=(P.deeds[L.id]||{}).score||0}
    else{
      tb=Math.max(0,Math.round(10000*(1-st.time/7200)));acc=st.stats.correct+st.stats.wrong?Math.round(3000*st.stats.correct/(st.stats.correct+st.stats.wrong)):0;
      final=st.score+5000+tb+acc;
      st.done=true;st.final=final;P.deeds[L.id]={score:final,time:Math.round(st.time),date:Date.now()};this.save();
    }
    const el=$('#cut');
    el.innerHTML=`<div class="cimg" style="background-image:url(${imgURL('cut_deed')})"></div><div class="vign"></div><canvas id="conf" style="position:absolute;inset:0;pointer-events:none"></canvas>
      <div class="dlg panel" id="dlg"><div class="who">Professor Har-Bur, Curator-General</div><div id="dtx"></div><div class="cnext">click to continue ▸</div></div>`;
    this.show('cut');this.music('deed');if(replay)this.replayExit();
    const lines=[`${h.name}! Come in, come in. I have just walked through every gallery of ${L.museum}.`,
      `Thirty treasures of ${L.name} — excavated with patience, identified with care, and displayed for the whole world to learn from.`,
      `That is what real archaeology is: not treasure hunting, but protecting the stories of people who lived thousands of years ago.`,
      `And so, by the authority of the Har-Bur Archaeological Society, I present to you… the deed to ${L.museum}!`];
    let k=0;
    const type=()=>{const t=lines[k];let n=0;const d=$('#dtx');clearInterval(this.typer);this.typer=setInterval(()=>{n+=2;d.textContent=t.slice(0,n);if(n%6===0)SFX.sfx('type');if(n>=t.length)clearInterval(this.typer)},22)};
    type();
    el.onclick=()=>{const d=$('#dtx');if(!d)return;if(d.textContent.length<lines[k].length){clearInterval(this.typer);d.textContent=lines[k];return}
      k++;SFX.sfx('click');if(k<lines.length)type();else{el.onclick=null;this.deed(li,final,tb,acc,replay)}};
  },
  deed(li,final,tb,acc,replay){
    const L=LEVELS[li],h=this.hero(),st=this.levelState(li),el=$('#cut'),dd=(this.prof.deeds[L.id]||{}).date||Date.now();
    $('#dlg').remove();
    const d=document.createElement('div');d.className='deed';
    d.innerHTML=`<div style="letter-spacing:6px;font-size:14px">THE HAR-BUR ARCHAEOLOGICAL SOCIETY</div><h3>Deed of Title</h3><div>This document grants full stewardship of</div><div class="mn">${esc(L.museum)}</div>
      <div>and its thirty treasures of ${esc(L.name)}<br>to <b>${esc(h.name)}</b>, ${esc(h.title)}</div><div style="margin-top:8px;font-size:14px">${new Date(dd).toLocaleDateString(undefined,{year:'numeric',month:'long',day:'numeric'})} · Final score ${fmtN(final)}</div>
      <div class="seal">H·B</div><div class="sig">Prof. Har-Bur, Curator-General</div>${replay?'<button class="btn gold" id="dBack" style="margin-top:16px">Back to the museum 🏛️</button>':'<button class="btn gold" id="dSign" style="margin-top:16px">Sign the deed ✍️</button>'}`;
    el.appendChild(d);SFX.sfx('unroll');requestAnimationFrame(()=>requestAnimationFrame(()=>d.classList.add('open')));
    setTimeout(()=>{SFX.sfx('stamp');this.confetti()},1500);setTimeout(()=>SFX.sfx('promo'),1700);
    if(replay)$('#dBack',d).onclick=()=>{SFX.sfx('click');this.endReplay()};
    else $('#dSign',d).onclick=()=>{SFX.sfx('click');this.initials(li,final,tb,acc)};
  },
  replayExit(){const el=$('#cut'),b=document.createElement('button');b.className='btn small';b.id='cutExit';b.textContent='← Back to museum';b.style.cssText='position:absolute;left:18px;top:16px;z-index:60';
    b.onclick=e=>{e.stopPropagation();SFX.sfx('click');this.endReplay()};el.appendChild(b)},
  endReplay(){const r=this.replay;this.replay=null;clearInterval(this.typer);$('#cut').onclick=null;if(r)this.openMuseum(r.li,r.from);else this.levels()},
  confetti(){
    const cv=$('#conf');if(!cv)return;cv.width=innerWidth;cv.height=innerHeight;const g=cv.getContext('2d');const ps=[];
    for(let i=0;i<220;i++)ps.push({x:innerWidth/2,y:innerHeight*.45,vx:(Math.random()-.5)*16,vy:-Math.random()*16-4,r:Math.random()*6,va:(Math.random()-.5)*.3,c:['#ffd27a','#ff5a8a','#5ee6c8','#fff','#7fb3ff','#f0a93a'][i%6],w:4+Math.random()*6});
    let f=0;const loop=()=>{g.clearRect(0,0,cv.width,cv.height);for(const p of ps){p.vy+=.25;p.vx*=.99;p.x+=p.vx;p.y+=p.vy;p.r+=p.va;g.save();g.translate(p.x,p.y);g.rotate(p.r);g.scale(1,Math.abs(Math.sin(p.r*2)));g.fillStyle=p.c;g.fillRect(-p.w/2,-3,p.w,6);g.restore()}
      if(++f<400&&document.body.contains(cv))requestAnimationFrame(loop)};loop();
  },
  initials(li,final,tb,acc){
    const L=LEVELS[li],st=this.levelState(li),h=this.hero();
    const b=UI.modal(`<h2>Sign with your initials</h2><div class="brk"><span>Dig score (finds, speed & answers)</span><span>${fmtN(st.score)}</span><span>Museum completed</span><span>+5,000</span><span>Time bonus (${fmtTime(st.time)})</span><span>+${fmtN(tb)}</span><span>Accuracy bonus (${st.stats.correct} right / ${st.stats.wrong} wrong)</span><span>+${fmtN(acc)}</span><span style="font-size:22px;color:var(--gold)">FINAL SCORE</span><span style="font-size:26px">${fmtN(final)}</span></div>
      <div class="initials">${[0,1,2].map(i=>`<input maxlength="1" data-i="${i}" autocomplete="off">`).join('')}</div><div style="text-align:center"><button class="btn gold" id="iGo">Record high score</button></div>`,{width:'640px',noClose:true});
    const ins=$$('.initials input',b);ins[0].focus();
    ins.forEach((x,i)=>{x.onkeydown=e=>{e.stopPropagation();if(e.key==='Backspace'&&!x.value&&i>0)ins[i-1].focus();if(e.key==='Enter')$('#iGo').click()};x.oninput=()=>{x.value=x.value.replace(/[^a-z0-9]/gi,'').toUpperCase();if(x.value){SFX.sfx('type');if(i<2)ins[i+1].focus()}}});
    $('#iGo',b).onclick=()=>{const ini=(ins.map(x=>x.value||'').join('')||'???').padEnd(3,'-').toUpperCase();
      const r=Store.addScore(L.id,{ini,score:final,hero:h.name,time:Math.round(st.time),date:Date.now()});UI.close();SFX.sfx('stamp');
      this.scores(L.id,()=>{const P=this.prof;if(LEVELS.every(l=>P.deeds[l.id])&&!P.golden)this.goldenKey();else this.levels()},r.id)};
  },
  scores(lv,next,hl){
    const el=$('#scores');const all=Store.scores();lv=lv||LEVELS[0].id;
    el.innerHTML=`<div class="bgimg" style="background-image:url(${imgURL('map')})"></div><div class="bgdim"></div><div class="page"><h1>🏆 Hall of Fame</h1>
      <div class="tabs">${LEVELS.map(l=>`<button data-lv="${l.id}" class="${l.id===lv?'on':''}">${esc(l.name)}</button>`).join('')}</div>
      <div class="panel" style="width:min(760px,100%);padding:16px"><table class="hs"><tr><th>#</th><th>Initials</th><th>Score</th><th>Archaeologist</th><th>Time</th><th>Date</th></tr>
      ${(all[lv]||[]).map((e,i)=>`<tr class="${e.id===hl?'me':''}"><td>${i+1}</td><td class="bun">${esc(e.ini)}</td><td><b>${fmtN(e.score)}</b></td><td>${esc(e.hero)}</td><td>${fmtTime(e.time)}</td><td>${new Date(e.date).toLocaleDateString()}</td></tr>`).join('')||'<tr><td colspan="6" style="opacity:.6;text-align:center;padding:30px">No scores yet — earn a museum deed to sign the Hall of Fame!</td></tr>'}</table></div>
      <button class="btn gold" id="hsNext" style="margin-top:18px">Continue</button></div>`;
    this.show('scores');
    $$('.tabs button',el).forEach(b=>b.onclick=()=>{SFX.sfx('click');this.scores(b.dataset.lv,next,hl)});
    $('#hsNext').onclick=()=>{SFX.sfx('click');next()};
  },
  goldenKey(replay){
    const P=this.prof;if(!replay){P.golden=true;this.save()}
    const el=$('#cut');
    el.innerHTML=`<div class="cimg" style="background-image:url(${imgURL('cut_key')})"></div><div class="raysBig"></div><div class="vign"></div><canvas id="conf" style="position:absolute;inset:0;pointer-events:none"></canvas>
      <div class="bigTitle" id="gk1">Five Museums. Five Deeds.</div>
      <div class="dlg panel" id="dlg"><div class="who">Professor Har-Bur, Curator-General</div><div id="dtx"></div><div class="cnext">click to continue ▸</div></div>`;
    this.show('cut');this.music('key');if(replay)this.replayExit();
    setTimeout(()=>$('#gk1')&&$('#gk1').classList.add('on'),400);
    const lines=['Mesopotamia. Egypt. India. China. Greece. You have done what no archaeologist in our Society has ever done.',
      'This is the Golden Key of the Har-Bur Society. There are only a handful in the world.',
      'It opens the doors of every museum on Earth. Their collections — and their stories — are now yours to explore.',
      'Welcome, Master Archaeologist. The Hall of All Museums awaits.'];
    let k=0;const type=()=>{const t=lines[k];let n=0;const d=$('#dtx');clearInterval(this.typer);this.typer=setInterval(()=>{n+=2;d.textContent=t.slice(0,n);if(n%6===0)SFX.sfx('type');if(n>=t.length)clearInterval(this.typer)},22)};
    setTimeout(()=>{SFX.sfx('promo');this.confetti()},800);type();
    el.onclick=()=>{const d=$('#dtx');if(!d)return;if(d.textContent.length<lines[k].length){clearInterval(this.typer);d.textContent=lines[k];return}
      k++;SFX.sfx('sparkle',1.5);if(k===2)$('#gk1').textContent='The Golden Key';if(k<lines.length)type();else{el.onclick=null;if(replay)this.endReplay();else this.worldHall()}};
  },
  worldHall(){
    const el=$('#world');
    el.innerHTML=`<div class="bgimg kenburns" style="background-image:url(${imgURL('mus_world')})"></div><div class="bgdim" style="background:linear-gradient(180deg,rgba(0,0,0,.35),rgba(0,0,0,.75))"></div><button class="btn small backBtn" id="wBack">← Dig sites</button>
      <div class="page"><h1>🗝️ The Hall of All Museums</h1><p style="font-size:18px;opacity:.9;margin-top:6px">Your Golden Key opens every gallery. Step through an arch, or explore the atlas of the world’s real museums.</p>
      <div class="arches">${LEVELS.map((l,i)=>`<div class="arch" data-li="${i}" style="background-image:url(${imgURL(l.mus)})">${esc(l.museum)}</div>`).join('')}</div>
      <button class="btn gold" id="wAtlas" style="margin-top:22px">🌍 Atlas of Real Museums</button></div>`;
    this.show('world');this.music('world');
    $('#wBack').onclick=()=>{SFX.sfx('click');this.levels()};
    $$('.arch',el).forEach(a=>a.onclick=()=>{SFX.sfx('whoosh');this.openMuseum(+a.dataset.li,'world')});
    $('#wAtlas').onclick=()=>this.atlas();
  },
  atlas(){
    const groups=MUSEUMS.map(m=>({m,items:[]}));
    const many=[];LEVELS.forEach((l,li)=>l.arts.forEach((a,i)=>{const g=groups.find(g=>g.m[4].test(a[4]));if(g)g.items.push([li,i]);else many.push([li,i])}));
    const used=groups.filter(g=>g.items.length).sort((a,b)=>b.items.length-a.items.length);
    const P=(lat,lon)=>[(lon+180)*10,(90-lat)*10];
    const polys=(window.WORLD_POLYS||[]).map(p=>`<polygon points="${p[1].join(',')}"/>`).join('');
    const b=UI.modal(`<h2>🌍 Atlas of Real Museums</h2><p style="opacity:.85;margin-bottom:10px">Every artifact in your five museums is based on a real object. Click a golden pin to see which of your treasures live there today.</p>
      <div class="atlas"><svg viewBox="0 120 3600 1500" preserveAspectRatio="xMidYMid meet"><defs><radialGradient id="pg"><stop offset="0" stop-color="#fff6c8"/><stop offset="1" stop-color="#e3a63c"/></radialGradient></defs>
      <g fill="#c9a24a" fill-opacity=".28" stroke="#ffd27a" stroke-opacity=".5" stroke-width="1.5">${polys}</g>
      ${used.map((g,k)=>{const[x,y]=P(g.m[2],g.m[3]);return`<g class="pin" data-k="${k}"><circle cx="${x}" cy="${y}" r="${24+Math.min(26,g.items.length*3)}" fill="url(#pg)" stroke="#5a3408" stroke-width="5"/><text x="${x}" y="${y+14}" text-anchor="middle" font-size="40" font-family="Bungee" fill="#3a2206">${g.items.length}</text></g>`}).join('')}</svg></div>
      <div id="atl" style="margin-top:12px;min-height:80px"><p style="opacity:.6">Select a pin…</p></div>
      <h3 class="cin" style="color:var(--gold);font-size:20px;margin-top:14px">Common treasures — found in many museums worldwide</h3><div class="crate" id="atlMany" style="margin-top:8px">${many.map(([li,i])=>{const A=ART(li,i);return`<div class="it" data-li="${li}" data-i="${i}"><img src="${imgURL(A.img)}" alt=""><span>${esc(A.name)}</span></div>`}).join('')}</div>`,{width:'1080px'});
    $$('#atlMany .it',b).forEach(it=>it.onclick=()=>{UI.close();UI.exhibit(+it.dataset.li,+it.dataset.i)});
    $$('.pin',b).forEach(p=>p.onclick=()=>{const g=used[+p.dataset.k];SFX.sfx('ding');
      $('#atl',b).innerHTML=`<h3 class="cin" style="color:var(--gold);font-size:22px">${esc(g.m[0])} <span style="opacity:.7;font-size:15px">· ${esc(g.m[1])}</span></h3><div class="crate" style="margin-top:8px">${g.items.map(([li,i])=>{const A=ART(li,i);return`<div class="it" data-li="${li}" data-i="${i}"><img src="${imgURL(A.img)}" alt=""><span>${esc(A.name)}</span><span style="opacity:.6;font-size:12px">${esc(LEVELS[li].museum)}</span></div>`}).join('')}</div>`;
      $$('#atl .it',b).forEach(it=>it.onclick=()=>{UI.close();UI.exhibit(+it.dataset.li,+it.dataset.i)})});
  },
  /* ---------- curator mode: type "museum" anywhere (not in a text box) ---------- */
  cheatOn:false,snap:null,cheatBuf:'',cheatT:0,replay:null,
  cheatKey(e){
    if(e.repeat||e.ctrlKey||e.metaKey||e.altKey||!e.key||e.key.length!==1)return false;
    const now=performance.now();if(now-this.cheatT>2500)this.cheatBuf='';this.cheatT=now;
    this.cheatBuf=(this.cheatBuf+e.key.toLowerCase()).slice(-6);
    if(this.cheatBuf==='museum'){this.cheatBuf='';this.cheatToggle();return true}
    return false;
  },
  cheatClean(){ // drop any open modal / cutscene timers without running their callbacks
    const m=$('#modal');if(m)m.classList.remove('on');UI.modalOpen=false;UI.onClose=null;Dig.paused=false;Dig.mouse.down=false;Dig.keys={};
    clearInterval(this.typer);const c=$('#cut');if(c)c.onclick=null;this.victoryPending=false;this.replay=null;
  },
  cheatBadge(on){let b=$('#cheatBadge');if(on&&!b){b=document.createElement('div');b.id='cheatBadge';b.textContent='CURATOR MODE';document.body.appendChild(b)}else if(!on&&b)b.remove()},
  cheatToggle(){
    const dl=(this.scr==='dig'||(this.scr==='museum'&&this.musFrom==='dig'))&&Dig.L?Dig.li:null;
    if(!this.cheatOn){
      // keep the live dig in the in-memory profile (never in storage), then snapshot everything
      if(dl!=null&&this.prof&&Dig.st&&Dig.tiles&&Dig.L&&this.prof.levels[Dig.L.id]===Dig.st){Dig.st.tiles=rleEnc(Dig.tiles);Dig.st.px=Dig.p.x;Dig.st.py=Dig.p.y}
      this.snap={prof:this.prof?JSON.parse(JSON.stringify(this.prof)):null,slot:this.slot,scr:this.scr,digLi:dl};
      this.cheatOn=true;Store.frozen=true;this.cheatClean();
      if(!this.prof)this.prof=newProfile('amara');
      const P=this.prof;
      LEVELS.forEach((l,li)=>{P.unlocked[l.id]=true;const st=this.levelState(li);
        if(!st.arts||st.arts.length<30)st.arts=[...Array(30).keys()].map(i=>({i,s:'x',x:0,y:0,first:true,ft:0,ex:Date.now()}));
        else st.arts.forEach(a=>{a.s='x';a.first=true});
        if(!st.tiles){Dig.gen(st.seed);st.tiles=rleEnc(Dig.tiles)} // a ready, empty site so "Visit site" never re-buries anything
        st.done=true;
        if(!P.deeds[l.id])P.deeds[l.id]={score:st.final||(20000+li*2500),time:Math.round(st.time)||3600,date:Date.now(),cheat:true}});
      P.golden=true;
      Dig.st=null;Dig.L=null;this.cheatBadge(true);
      this.levels();SFX.sfx('unlock');
      UI.toastScreen('🏛️ Curator mode ON — every site unlocked, all 150 artifacts on display. Type "museum" again to leave.','good');
    }else{
      const s=this.snap;this.snap=null;this.cheatOn=false;Store.frozen=false;this.cheatClean();this.cheatBadge(false);
      this.prof=s.prof;this.slot=s.slot;Dig.st=null;Dig.L=null;
      if(!s.prof||['title','boot'].includes(s.scr))this.title();
      else if(['slots','heroes'].includes(s.scr))this.slots();
      else if(s.digLi!=null)this.enterLevel(s.digLi);
      else this.levels();
      SFX.sfx('click');UI.toastScreen('Curator mode OFF — your game is back the way it was.');
    }
  },
  /* ---------- input & loop ---------- */
  input(){
    const D=Dig,cv=$('#game');
    addEventListener('keydown',e=>{
      if(e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA')return;
      if(this.cheatKey(e))return;
      if(this.scr==='dig'&&!UI.modalOpen){
        D.keys[e.code]=true;
        if(['Space','ArrowUp','ArrowDown'].includes(e.code))e.preventDefault();
        const k=e.key.toLowerCase();
        if('1234'.includes(e.key)&&e.key.length===1)this.setTool(TOOLS[+e.key-1]);
        else if(k==='l')D.placeLamp();else if(k==='m'||k==='e'&&D.p.x<17*TS)this.openMuseum(D.li);
        else if(e.key==='Escape'||k==='p')this.pauseMenu();
      }else if(e.key==='Escape'&&UI.modalOpen&&!$('#mbox .initials'))UI.close();
      if(e.key.toLowerCase()==='n'&&!UI.modalOpen){const m=SFX.toggleMute();UI.toastScreen(m?'🔇 Muted':'🔊 Sound on')}
    });
    addEventListener('keyup',e=>{D.keys[e.code]=false});
    addEventListener('blur',()=>{D.keys={};D.mouse.down=false});
    cv.addEventListener('mousemove',e=>{D.mouse.x=e.clientX;D.mouse.y=e.clientY;D.mouse.in=true});
    cv.addEventListener('mouseleave',()=>{D.mouse.in=false;D.mouse.down=false});
    cv.addEventListener('mousedown',e=>{if(e.button===0){D.mouse.down=true;D.mouse.x=e.clientX;D.mouse.y=e.clientY;D.mouse.in=true}});
    addEventListener('mouseup',()=>{D.mouse.down=false});
    cv.addEventListener('contextmenu',e=>e.preventDefault());
    cv.addEventListener('wheel',e=>{if(this.scr!=='dig')return;const i=TOOLS.indexOf(D.tool);this.setTool(TOOLS[(i+(e.deltaY>0?1:3))%4])},{passive:true});
    // touch: tap-and-hold digs, simple on-screen movement via drag direction
    cv.addEventListener('touchstart',e=>{const t=e.touches[0];D.mouse.x=t.clientX;D.mouse.y=t.clientY;D.mouse.in=true;D.mouse.down=true;e.preventDefault()},{passive:false});
    cv.addEventListener('touchmove',e=>{const t=e.touches[0];D.mouse.x=t.clientX;D.mouse.y=t.clientY;e.preventDefault()},{passive:false});
    cv.addEventListener('touchend',()=>{D.mouse.down=false});
    document.addEventListener('visibilitychange',()=>{if(document.hidden&&this.scr==='dig')this.save()});
  },
  loop(ts){
    const dt=Math.min(.05,(ts-(this.lastT||ts))/1000);this.lastT=ts;
    if(this.scr==='dig'&&Dig.st){
      if(!Dig.paused&&!document.hidden)Dig.update(dt);
      Render.draw(dt);
      Dig.hudT-=dt;if(Dig.hudT<=0){Dig.hudT=.25;UI.hud();
        const dep=clamp(((Dig.p.y/TS)-BASE-1)/22,0,1);SFX.setMuffle(lerp(20000,700,Math.pow(dep,.7)))}
      Dig.saveT+=dt;if(this.saveSoon||Dig.saveT>20){this.saveSoon=false;Dig.saveT=0;this.save()}
    }
    requestAnimationFrame(t=>this.loop(t));
  },
  async start(){
    Render.init();this.input();
    await loadPics();
    if(document.fonts&&document.fonts.ready)await Promise.race([document.fonts.ready,new Promise(r=>setTimeout(r,1500))]);
    this.boot();requestAnimationFrame(t=>this.loop(t));
    window.__ready=true;
  }
};
UI.toastScreen=function(msg,cls=''){let box=$('#stoast');if(!box){box=document.createElement('div');box.id='stoast';box.style.cssText='position:fixed;left:50%;top:12%;transform:translateX(-50%);z-index:80;display:flex;flex-direction:column;gap:8px;align-items:center;pointer-events:none';document.body.appendChild(box)}
  const d=document.createElement('div');d.className='tst '+cls;d.textContent=msg;box.appendChild(d);setTimeout(()=>{d.style.transition='opacity .5s';d.style.opacity=0;setTimeout(()=>d.remove(),500)},3200)};
/* ---------- test / debug hooks (used by automated tests) ---------- */
window.HB={Game,Dig,UI,Store,LEVELS,HEROES,CAMP,BASE,CAMP_PROPS,PROP_SINK,NEAR_R,
  newGame(slot=0,hero='amara'){Game.slot=slot;Game.prof=newProfile(hero);Game.save();Game.levels()},
  arts(){return Dig.st.arts.map(a=>({...a}))},
  tp(x,y){Dig.p.x=x*TS+TS/2;Dig.p.y=y*TS;Dig.p.vx=Dig.p.vy=0;Dig.cam.x=Dig.p.x;Dig.cam.y=Dig.p.y},
  aim(tx,ty){Dig.cam.shake=0;Render.draw(0);const z=Dig.cam.z;const W=Render.cv.width,H=Render.cv.height;const vw=W/z,vh=H/z;const cx=clamp(Dig.cam.x,vw/2,WW*TS-vw/2),cy=clamp(Dig.cam.y,vh/2,WH*TS-vh/2);
    const ox=Math.round(W/2-cx*z),oy=Math.round(H/2-cy*z);Dig.mouse.x=((tx+.5)*TS*z+ox)/Render.dpr;Dig.mouse.y=((ty+.5)*TS*z+oy)/Render.dpr;Dig.mouse.in=true;Render.draw(0)},
  digFor(sec,step=1/60){Dig.mouse.down=true;Dig.cam.shake=0;for(let t=0;t<sec&&Dig.mouse.down;t+=step){Dig.cam.shake=0;Dig.updateDig(step);}const d=Dig.mouse.down;Dig.mouse.down=false;Dig.updateDig(step);return d}
};
window.addEventListener('load',()=>Game.start());
