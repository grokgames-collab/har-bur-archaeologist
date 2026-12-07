import asyncio, json, sys, os
from playwright.async_api import async_playwright
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL='file://'+os.path.join(R,'har-bur-archaeologist.html')
SH=os.path.join(R,'shots')
results=[]
def check(name,cond,extra=''):
    results.append((name,bool(cond),extra)); print(('PASS ' if cond else 'FAIL ')+name+(' — '+str(extra) if extra else ''),flush=True)
CARVE="""(a)=>{const D=HB.Dig;const W=360;for(let y=a.y-2;y<=a.y;y++)for(let x=a.x-3;x<=a.x-1;x++)D.tiles[y*W+x]=1;for(let x=a.x-4;x<=a.x;x++)if(D.tiles[(a.y+1)*W+x]<2)D.tiles[(a.y+1)*W+x]=2;
  D.tiles[(a.y+1)*W+a.x-2]=2;D.tiles[(a.y+1)*W+a.x-1]=2;D.tiles[(a.y+1)*W+a.x-3]=2;
  for(let y=a.y-1;y<=a.y+1;y++)for(let x=a.x;x<=a.x+1;x++)if(!(x===a.x&&y===a.y)&&D.tiles[y*W+x]<2)D.tiles[y*W+x]=2;
  HB.tp(a.x-2,a.y+1);D.p.face=1;return true}"""
async def main():
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--autoplay-policy=no-user-gesture-required'])
        ctx=await b.new_context(viewport={'width':1920,'height':1080})
        page=await ctx.new_page()
        errs=[];net=[]
        page.on('console',lambda m: errs.append(m.text) if m.type=='error' else None)
        page.on('pageerror',lambda e: errs.append('PAGEERROR '+str(e)))
        page.on('request',lambda r: net.append(r.url) if not (r.url.startswith('data:') or r.url.startswith('file:') or r.url.startswith('blob:')) else None)
        await page.goto(URL); await page.wait_for_function('window.__ready===true',timeout=60000)
        await page.screenshot(path=SH+'/01_boot.png')
        await page.click('#boot'); await page.wait_for_timeout(1500)
        await page.screenshot(path=SH+'/02_title.png')
        # new game via UI
        await page.click('#tPlay'); await page.wait_for_timeout(600)
        await page.screenshot(path=SH+'/03_slots.png')
        await page.click('.slot[data-i="0"]'); await page.wait_for_timeout(600)
        await page.click('.hcard[data-id="sofia"]'); await page.wait_for_timeout(400)
        await page.screenshot(path=SH+'/04_heroes.png')
        await page.click('#hGo'); await page.wait_for_timeout(700)
        un=await page.evaluate('HB.Game.prof.unlocked')
        check('only Mesopotamia unlocked at start', un=={'meso':True,'egypt':False,'india':False,'china':False,'greece':False}, un)
        # codes, via the real input box, mixed case
        for code,lv in [('wrong',None),('BRYSA','egypt'),('Melbey','india'),('mD','china'),(' CeR ','greece')]:
            await page.fill('#code',code); await page.click('#codeGo'); await page.wait_for_timeout(350)
            u=await page.evaluate('HB.Game.prof.unlocked')
            if lv: check(f'code {code!r} unlocks {lv}', u[lv])
            else: check('wrong code unlocks nothing', sum(u.values())==1)
        order=await page.evaluate("[...document.querySelectorAll('.lv .nm')].map(e=>e.textContent)")
        check('level order', order==['Mesopotamia','Egypt','India','China','Greece'], order)
        await page.screenshot(path=SH+'/05_levels.png')
        # enter Mesopotamia
        await page.click('[data-dig="0"]'); await page.wait_for_timeout(2500)
        await page.evaluate('HB.UI.close()'); await page.wait_for_timeout(2500)
        await page.screenshot(path=SH+'/06_dig_surface.png')
        n=await page.evaluate("HB.arts().length"); check('30 artifacts hidden', n==30)
        r=await page.evaluate("""(()=>({mini:!!document.querySelector('#mini,canvas#minimap,.minimap'),survey:!!document.querySelector('#bSurvey'),fn:typeof HB.Dig.survey,
          imgs:document.querySelectorAll('#tools img').length,svgs:document.querySelectorAll('#tools svg').length,
          heroes:HB.HEROES.every(h=>PIC['hero_'+h.id]&&PIC['hero_'+h.id].width>0&&SPRMETA[h.id].length===12),
          ter:['meso','egypt','india','china','greece'].every(l=>[0,1,2,3,4,5,6,7,8].every(k=>PIC['ter_'+l+'_'+k].width>0)),
          hud:document.querySelector('#hud').innerText}))()""")
        check('no minimap / map / radar UI in the dig', not r['mini'] and not r['survey'] and r['fn']=='undefined', r)
        check('toolbar uses painted tool art (no vector icons)', r['imgs']==5 and r['svgs']==0, (r['imgs'],r['svgs']))
        check('all 10 anime hero sprite sheets + 45 terrain swatches loaded', r['heroes'] and r['ter'])
        check('HUD text reveals no locations/distances', not any(w in r['hud'].lower() for w in ['signal','echo','survey','nearest','distance']), r['hud'][:200])
        r=await page.evaluate("""(()=>{const D=HB.Dig,R=1;let bad=0,tot=0;for(let y=0;y<96;y++)for(let x=0;x<360;x++){const v=D.hint[y*360+x];if(!v)continue;tot++;
          if(!D.st.arts.some(a=>(a.s==='b'||a.s==='e')&&Math.max(Math.abs(a.x-x),Math.abs(a.y-y))<=R))bad++}return[bad,tot]})()""")
        check('soil hints are strictly local (within 1 tile of a buried find)', r[0]==0 and r[1]<=30*9, r)
        await page.keyboard.press('q'); await page.wait_for_timeout(300)
        check('Q no longer triggers any detector', not await page.evaluate("HB.UI.modalOpen") and await page.evaluate("!document.querySelector('#toast').innerText.toLowerCase().includes('survey')"))
        keys=await page.evaluate("[...document.querySelectorAll('#tools .k')].map(e=>e.textContent.trim())")
        check('toolbar hotkeys are 1, 2, 3, 4 and L (lamp is L, not 4)', keys==['1','2','3','4','L'], keys)
        spread=await page.evaluate("(()=>{const a=HB.arts();const xs=a.map(q=>q.x),ys=a.map(q=>q.y);return[Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)]})()")
        check('artifacts spread across huge site', spread[1]-spread[0]>250 and spread[3]-spread[2]>40, spread)
        closed=await page.evaluate("HB.arts().every(a=>HB.Dig.closed8(a.x,a.y))"); check('all artifacts fully buried at start', closed)
        # walk + dig a real tile with the shovel from the surface
        r=await page.evaluate("""(()=>{const D=HB.Dig;HB.tp(60,D.surf[60]);for(let i=0;i<30;i++)D.updatePlayer(1/60);const tx=61,ty=D.surf[61];HB.aim(tx,ty);const before=D.tileAt(tx,ty);HB.Game.setTool('shovel');HB.digFor(2);return[before,D.tileAt(tx,ty)]})()""")
        check('shovel digs a soil tile', r[0]>=2 and r[1]==1, r)
        # --- improper digging: shovel on an artifact
        a0=await page.evaluate("(()=>{const a=HB.Dig.st.arts[0];return{x:a.x,y:a.y,i:a.i}})()")
        await page.evaluate(CARVE,a0)
        await page.evaluate(f"HB.aim({a0['x']},{a0['y']});HB.Game.setTool('shovel');HB.digFor(2)")
        a1=await page.evaluate("(()=>{const a=HB.Dig.st.arts[0];return{x:a.x,y:a.y,s:a.s,m:HB.Dig.st.stats.mishaps}})()")
        check('shovel on artifact re-hides it elsewhere', (a1['x'],a1['y'])!=(a0['x'],a0['y']) and a1['s']=='b' and a1['m']==1, (a0,a1))
        check('re-hidden artifact is buried (not exposed)', await page.evaluate("(()=>{const a=HB.Dig.st.arts[0];return HB.Dig.closed8(a.x,a.y)&&HB.Dig.tiles[a.y*360+a.x]===2})()"))
        # --- improper digging: pickaxe right beside an artifact
        await page.evaluate(CARVE,a1)
        await page.evaluate(f"HB.aim({a1['x']-1},{a1['y']+1});HB.Game.setTool('pick');HB.digFor(2)")
        a2=await page.evaluate("(()=>{const a=HB.Dig.st.arts[0];return{x:a.x,y:a.y,s:a.s,m:HB.Dig.st.stats.mishaps}})()")
        check('pickaxe beside artifact re-hides it', (a2['x'],a2['y'])!=(a1['x'],a1['y']) and a2['m']==2, (a1,a2))
        # --- proper technique: trowel then brush
        await page.evaluate(CARVE,a2)
        await page.screenshot(path=SH+'/07_dig_underground_hints.png')
        r=await page.evaluate(f"(()=>{{HB.aim({a2['x']},{a2['y']});HB.Game.setTool('brush');HB.digFor(1);const s1=HB.Dig.st.arts[0].s;HB.Game.setTool('trowel');HB.digFor(3);const s2=HB.Dig.st.arts[0].s;return[s1,s2]}})()")
        check('brush on buried artifact does nothing (needs trowel first)', r[0]=='b', r)
        check('trowel exposes artifact', r[1]=='e', r)
        await page.wait_for_timeout(300); await page.screenshot(path=SH+'/08_exposed.png')
        sc0=await page.evaluate('HB.Dig.st.score')
        await page.evaluate(f"HB.aim({a2['x']},{a2['y']});HB.Game.setTool('brush');HB.digFor(4)")
        r=await page.evaluate("[HB.Dig.st.arts[0].s,HB.Dig.st.score,HB.UI.modalOpen,HB.Dig.st.stats.finds]")
        check('brush extracts exposed artifact → info card', r[0]=='f' and r[2] and r[3]==1, r)
        check('find speed bonus added to score', r[1]>sc0, (sc0,r[1]))
        await page.wait_for_timeout(900); await page.screenshot(path=SH+'/09_findcard.png')
        card=await page.evaluate("document.querySelector('#mbox h2').textContent")
        name0=await page.evaluate("HB.LEVELS[0].arts[HB.Dig.st.arts[0].i][0]")
        check('info card shows the real artifact name', card==name0, card)
        await page.evaluate('HB.UI.close()')
        # --- museum + quiz wrong → rebury
        await page.keyboard.press('m'); await page.wait_for_timeout(1200)
        await page.screenshot(path=SH+'/10_museum_desk.png')
        await page.click('.crate .it'); await page.wait_for_timeout(500)
        await page.screenshot(path=SH+'/11_quiz.png')
        k=await page.evaluate("HB.UI.curQuiz.opts.findIndex(o=>!o.ok)")
        await page.click(f'.ans button[data-k="{k}"]'); await page.wait_for_timeout(400)
        r=await page.evaluate("(()=>{const a=HB.Dig.st.arts[0];return{s:a.s,x:a.x,y:a.y,w:HB.Dig.st.stats.wrong,closed:HB.Dig.closed8(a.x,a.y)}})()")
        check('wrong answer re-buries artifact randomly underground', r['s']=='b' and r['w']==1 and r['closed'] and (r['x'],r['y'])!=(a2['x'],a2['y']), r)
        await page.click('#qOk'); await page.wait_for_timeout(400)
        # find it again quickly through real tools
        a3=await page.evaluate("(()=>{const a=HB.Dig.st.arts[0];return{x:a.x,y:a.y}})()")
        await page.evaluate("HB.UI.close();HB.Game.show('dig')")
        await page.evaluate(CARVE,a3)
        await page.evaluate(f"HB.aim({a3['x']},{a3['y']});HB.Game.setTool('trowel');HB.digFor(3);HB.Game.setTool('brush');HB.digFor(4);HB.UI.close()")
        sc1=await page.evaluate('HB.Dig.st.score')
        await page.evaluate("HB.Game.openMuseum(0)"); await page.wait_for_timeout(900)
        if not await page.evaluate('HB.UI.modalOpen'): await page.click('#mDesk')
        await page.wait_for_timeout(300)
        await page.click('.crate .it'); await page.wait_for_timeout(400)
        k=await page.evaluate("HB.UI.curQuiz.opts.findIndex(o=>o.ok)")
        await page.keyboard.press(str(k+1)); await page.wait_for_timeout(400)
        await page.screenshot(path=SH+'/12_quiz_right.png')
        r=await page.evaluate("[HB.Dig.st.arts[0].s,HB.Dig.st.score,HB.Dig.st.stats.correct]")
        check('right answer → exhibit', r[0]=='x' and r[2]==1, r)
        check('re-find gives no find points, right answer +500', r[1]==sc1+500, (sc1,r[1]))
        await page.click('#qOk'); await page.wait_for_timeout(900)
        nfull=await page.evaluate("document.querySelectorAll('.case.full').length"); check('exhibit appears in gallery', nfull==1, nfull)
        await page.click('.case.full'); await page.wait_for_timeout(800)
        await page.mouse.move(800,450); await page.mouse.down(); await page.mouse.move(900,420,steps=5); await page.mouse.up()
        await page.screenshot(path=SH+'/13_exhibit.png')
        await page.evaluate('HB.UI.close()')
        # --- save / load
        await page.evaluate("HB.Game.show('dig');HB.Game.save()")
        snap=await page.evaluate("JSON.stringify({t:rleEnc(HB.Dig.tiles),a:HB.Dig.st.arts,s:HB.Dig.st.score,u:HB.Game.prof.unlocked})")
        await page.reload(); await page.wait_for_function('window.__ready===true',timeout=60000)
        await page.click('#boot'); await page.wait_for_timeout(500); await page.click('#tPlay'); await page.wait_for_timeout(500)
        await page.click('.slot[data-i="0"]'); await page.wait_for_timeout(600)
        await page.click('[data-dig="0"]'); await page.wait_for_timeout(1500)
        snap2=await page.evaluate("JSON.stringify({t:rleEnc(HB.Dig.tiles),a:HB.Dig.st.arts,s:HB.Dig.st.score,u:HB.Game.prof.unlocked})")
        check('save/load restores map, artifacts, score & unlocks', snap==snap2)
        check('hero restored', await page.evaluate("HB.Game.prof.hero")=='sofia')
        # underground lighting shot
        await page.evaluate("(()=>{const D=HB.Dig;const x=120,y=D.surf[120]+22;for(let yy=y-3;yy<=y;yy++)for(let xx=x-8;xx<=x+8;xx++)D.tiles[yy*360+xx]=1;D.st.lamps.push([x-6,y-2],[x+6,y-2]);HB.tp(x,y+1);D.mmDirty=true})()")
        await page.wait_for_timeout(1500); await page.screenshot(path=SH+'/14_underground_light.png')
        fps=await page.evaluate("new Promise(r=>{let n=0;const t0=performance.now();const f=()=>{n++;if(performance.now()-t0<3000)requestAnimationFrame(f);else r(n/3)};requestAnimationFrame(f)})")
        check('dig renders at playable frame rate (headless, software)', fps>20, round(fps,1))
        # --- victory flow
        await page.evaluate("(()=>{const st=HB.Dig.st;st.arts.forEach((a,i)=>{a.s=i===29?'f':'x';a.first=true});HB.Game.openMuseum(0)})()"); await page.wait_for_timeout(900)
        if not await page.evaluate('HB.UI.modalOpen'): await page.click('#mDesk')
        await page.wait_for_timeout(300); await page.click('.crate .it'); await page.wait_for_timeout(300)
        k=await page.evaluate("HB.UI.curQuiz.opts.findIndex(o=>o.ok)")
        await page.click(f'.ans button[data-k="{k}"]'); await page.wait_for_timeout(300); await page.click('#qOk'); await page.wait_for_timeout(1500)
        check('30th exhibit triggers victory cutscene', await page.evaluate("HB.Game.scr")=='cut')
        await page.screenshot(path=SH+'/15_victory.png')
        for _ in range(12):
            if await page.query_selector('.deed'): break
            await page.click('#cut'); await page.wait_for_timeout(250)
        await page.wait_for_timeout(2200); await page.screenshot(path=SH+'/16_deed.png')
        check('deed awarded', await page.evaluate("!!HB.Game.prof.deeds.meso"))
        await page.click('#dSign'); await page.wait_for_timeout(400)
        await page.keyboard.type('brl'); await page.wait_for_timeout(200)
        await page.screenshot(path=SH+'/17_initials.png')
        await page.click('#iGo'); await page.wait_for_timeout(600)
        hs=await page.evaluate("HB.Store.scores().meso")
        check('high score recorded with initials', hs and hs[0]['ini']=='BRL', hs and hs[0])
        await page.screenshot(path=SH+'/18_scores.png')
        await page.click('#hsNext'); await page.wait_for_timeout(500)
        check('returns to level select (no golden key yet)', await page.evaluate("HB.Game.scr")=='levels')
        # --- golden key: deeds for the rest; play greece victory
        await page.evaluate("(()=>{const G=HB.Game;['egypt','india','china'].forEach(id=>G.prof.deeds[id]={score:1,time:1,date:Date.now()});const st=G.levelState(4);G.openMuseum(4,'levels');})()"); await page.wait_for_timeout(600)
        await page.evaluate("(()=>{const G=HB.Game,st=G.levelState(4);st.arts.forEach(a=>{a.s='x'});G.victory(4)})()"); await page.wait_for_timeout(600)
        for _ in range(12):
            if await page.query_selector('.deed'): break
            await page.click('#cut'); await page.wait_for_timeout(200)
        await page.wait_for_timeout(1200); await page.click('#dSign'); await page.wait_for_timeout(300)
        await page.keyboard.type('MD'); await page.click('#iGo'); await page.wait_for_timeout(500); await page.click('#hsNext'); await page.wait_for_timeout(1500)
        check('five deeds → golden key cutscene', await page.evaluate("HB.Game.scr")=='cut' and await page.evaluate("HB.Game.prof.golden"))
        await page.screenshot(path=SH+'/19_goldenkey.png')
        for _ in range(14):
            if await page.evaluate("HB.Game.scr")=='world': break
            await page.click('#cut'); await page.wait_for_timeout(200)
        check('golden key opens the Hall of All Museums', await page.evaluate("HB.Game.scr")=='world')
        await page.wait_for_timeout(800); await page.screenshot(path=SH+'/20_world.png')
        await page.click('#wAtlas'); await page.wait_for_timeout(500)
        pins=await page.evaluate("document.querySelectorAll('.pin').length")
        tot=await page.evaluate("[...document.querySelectorAll('.pin text')].reduce((n,t)=>n+ +t.textContent,0)")
        check('atlas shows real museums worldwide', pins>=25, (pins,tot))
        await page.evaluate("document.querySelector('.pin').dispatchEvent(new MouseEvent('click',{bubbles:true}))"); await page.wait_for_timeout(300)
        await page.screenshot(path=SH+'/21_atlas.png')
        await page.evaluate('HB.UI.close()'); await page.click('.arch[data-li="2"]'); await page.wait_for_timeout(900)
        check('arch opens another museum gallery', await page.evaluate("HB.Game.scr")=='museum')
        await page.screenshot(path=SH+'/22_museum_india.png')
        # Kai perk
        r=await page.evaluate("""(()=>{const G=HB.Game;G.prof.hero='kai';G.prof.levels.china=null;G.enterLevel(3);HB.UI.close();const a=HB.Dig.st.arts[0];return{x:a.x,y:a.y}})()""")
        await page.evaluate(CARVE,r)
        r2=await page.evaluate(f"(()=>{{HB.aim({r['x']},{r['y']});HB.Game.setTool('shovel');HB.digFor(2);const a=HB.Dig.st.arts[0];const first=[a.x,a.y,HB.Dig.st.kaiUsed];HB.digFor(2);return[first,[a.x,a.y]]}})()")
        check("Kai's perk saves the first heavy-tool mistake only", r2[0][0]==r['x'] and r2[0][2] and r2[1]!=[r['x'],r['y']], r2)
        await page.wait_for_timeout(500)
        # camp pad is flat and every surface prop sits on the ground at all 5 sites
        camp_reports=[]
        for li,name in enumerate(['meso','egypt','india','china','greece']):
            r=await page.evaluate("""(li)=>{const G=HB.Game;G.prof.seenTut=true;G.prof.levels[HB.LEVELS[li].id]=null;G.enterLevel(li);HB.UI.close();
              const D=HB.Dig,C=HB.CAMP,B=HB.BASE;
              const uneven=[...Array(C).keys()].filter(x=>D.surf[x]!==B);
              const feet=D.campFootings();
              const floating=feet.filter(p=>p.maxG-p.minG>0||p.opaqueY<p.groundY-2||Math.abs(p.opaqueY-(p.groundY+p.plant))>2);
              const spawnX=20*32,spawnOK=Math.abs((G.prof.levels[HB.LEVELS[li].id].px||D.p.x)-spawnX)<1?null:D.p.x;
              // fresh spawn sits on the pad
              const spawnY=Math.abs(D.p.y-D.groundY(D.p.x));
              const tx=8,ty=D.surf[8],before=D.tileAt(tx,ty);
              HB.tp(tx,ty);HB.aim(tx,ty);G.setTool('shovel');HB.digFor(2);
              return{name:HB.LEVELS[li].id,uneven,floating,feet,spawnY,before,after:D.tileAt(tx,ty),pad:D.campPad(tx,ty)}}""", li)
            camp_reports.append(r)
            check(f'{name} camp pad is flat (slopes start after the equipment)', not r['uneven'], r['uneven'][:8] if r['uneven'] else '')
            check(f'{name} every camp prop sits on the ground under its full footprint', not r['floating'], r['floating'] or [ {k:p[k] for k in ('n','groundY','opaqueY','plant','minG','maxG')} for p in r['feet'] ])
            check(f'{name} each prop\'s visible (opaque) base is within 2px of the ground', all(abs(p['opaqueY']-(p['groundY']+p['plant']))<=2 and p['opaqueY']>=p['groundY']-2 for p in r['feet']), r['feet'])
            check(f'{name} player spawns on the camp ground', r['spawnY']<=1, r['spawnY'])
            check(f'{name} camp surface under props cannot be dug', r['before']>=2 and r['after']==r['before'] and r['pad'], (r['before'],r['after'],r['pad']))
        # player shadow stays on the ground during a jump
        r=await page.evaluate("""()=>{const D=HB.Dig,x=50;HB.tp(x,D.surf[x]);for(let i=0;i<5;i++)D.updatePlayer(1/60);
          const g0=D.shadow();D.p.vy=-470;D.p.ground=false;const samples=[];
          for(let i=0;i<24;i++){D.updatePlayer(1/60);const s=D.shadow();samples.push({py:D.p.y,sy:s.y,rise:s.rise,g:D.p.ground,a:s.a})}
          const apex=samples.reduce((a,s)=>s.rise>a.rise?s:a);
          const stuck=samples.filter(s=>s.rise>10&&Math.abs(s.sy-s.py)<1.5);
          return{g0y:g0.y,apex,stuck:stuck.length,air:samples.filter(s=>s.rise>20).length}}""")
        check('player shadow stays at ground Y during a jump (does not ride the sprite)', r['apex']['rise']>30 and abs(r['apex']['sy']-r['g0y'])<=2 and r['stuck']==0 and r['air']>0, r)

        # proximity warning: in range vs out of range, no direction leaked
        r=await page.evaluate("""()=>{const D=HB.Dig,a=D.st.arts.find(q=>q.s==='b');
          const snap=(dx,dy)=>{HB.tp(a.x+dx,a.y+dy);D.mouse.in=false;D.updateNear(0);const el=document.querySelector('#nearWarn');
            return{on:D.near.on,d:D.near.d,cls:el?el.className:'',txt:el?el.innerText:'',html:el?el.innerHTML:'',keys:Object.keys(D.near)}};
          const far=snap(14,10), close2=snap(2,0), close3=snap(3,0), out4=snap(5,0), far2=snap(14,10);
          const blob=(close2.txt+' '+close2.html).toLowerCase();
          const leak=['north','south','east','west','left','right','above','below','arrow','tiles away',' meters','px away'].some(w=>blob.includes(w))||/[↗↖↙↘→←↑↓]/.test(close2.txt+close2.html);
          const hasMsg=/artifact nearby/i.test(close2.txt)&&/trowel|brush/i.test(close2.txt);
          return{far,close2,close3,out4,far2,leak,hasMsg,nearKeys:close2.keys}}""")
        check('proximity warning triggers within 2-3 tiles', r['close2']['on'] and r['close3']['on'] and r['hasMsg'] and 'on' in r['close2']['cls'], r)
        check('proximity warning stays off outside that range', (not r['far']['on']) and (not r['out4']['on']) and (not r['far2']['on']), r)
        check('proximity warning reveals no direction or exact location', not r['leak'] and 'dx' not in r['nearKeys'] and 'dy' not in r['nearKeys'] and 'ax' not in r['nearKeys'], r['nearKeys'])
        check('no JS errors', not errs, errs[:5])
        check('no network requests (fully self-contained)', not net, net[:5])
        await b.close()
    bad=[r for r in results if not r[1]]
    print(f"\n{len(results)-len(bad)}/{len(results)} passed")
    sys.exit(1 if bad else 0)
asyncio.run(main())
