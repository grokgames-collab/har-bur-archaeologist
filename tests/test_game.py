import json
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

        # ================= curator mode ("museum") + deed / golden key replays =================
        LS="({slots:[0,1,2].map(i=>localStorage.getItem('harbur_slot'+i)),scores:localStorage.getItem('harbur_scores')})"
        # normal play: See deed! only where a deed is earned; no Golden Key before it is earned
        r=await page.evaluate("""()=>{const out={};[0,1,4].forEach(li=>{HB.Game.openMuseum(li,'levels');out[li]={deed:!!document.querySelector('#mDeed'),key:!!document.querySelector('#mKey')}});return out}""")
        check('normal play: See deed! only in a deeded museum, no Golden Key yet', r['0']['deed'] and not r['1']['deed'] and not r['4']['deed'] and not any(v['key'] for v in r.values()), r)
        await page.evaluate("HB.Game.levels()"); await page.wait_for_timeout(300)
        # typing into a text box must NOT trigger it
        await page.click('#code'); await page.keyboard.type('museum',delay=30); await page.wait_for_timeout(200)
        check('typing "museum" in a text field does not trigger curator mode', not await page.evaluate("HB.Game.cheatOn") and await page.input_value('#code')=='museum')
        await page.fill('#code',''); await page.evaluate("document.activeElement&&document.activeElement.blur()")
        await page.evaluate("HB.Game.prof.unlocked={meso:true,egypt:false,india:false,china:false,greece:false}")
        PRE=await page.evaluate("""()=>({prof:JSON.stringify(HB.Game.prof),ex:HB.LEVELS.map((l,i)=>(HB.Game.prof.levels[l.id]||{arts:[]}).arts.filter(a=>a.s==='x').length)})""")
        LS0=await page.evaluate(LS)
        await page.keyboard.type('MuSeUm',delay=40); await page.wait_for_timeout(500)
        st=await page.evaluate("""()=>{const G=HB.Game,P=G.prof;return{on:G.cheatOn,frozen:HB.Store.frozen,un:P.unlocked,ex:HB.LEVELS.map((l,i)=>G.levelState(i).arts.filter(a=>a.s==='x').length),deeds:Object.keys(P.deeds).length,gold:P.golden,scr:G.scr,
          toast:(document.querySelector('#stoast')||{innerText:''}).innerText,badge:!!document.querySelector('#cheatBadge')}}""")
        check('typing "museum" (any case) turns Curator mode ON with a toast', st['on'] and st['frozen'] and 'Curator mode ON' in st['toast'] and st['badge'], st)
        check('curator mode unlocks all 5 sites, shows 150/150 exhibits, 5 deeds and the golden key', all(st['un'].values()) and sum(st['ex'])==150 and st['deeds']==5 and st['gold'], st)
        check('curator mode wrote nothing to save slots or the high-score table', await page.evaluate(LS)==LS0)
        await page.evaluate("HB.Game.openMuseum(4,'levels')"); await page.wait_for_timeout(500)
        r=await page.evaluate("({full:document.querySelectorAll('.case.full').length,deed:!!document.querySelector('#mDeed'),key:!!document.querySelector('#mKey')})")
        check('curator mode: Greece museum shows 30 exhibits, See deed! and Golden Key buttons', r['full']==30 and r['deed'] and r['key'], r)
        await page.screenshot(path=SH+'/23_museum_cheat_greece.png')
        DEED=await page.evaluate("JSON.stringify(HB.Game.prof.deeds)")
        # replay the Greece deed: no initials step, no score/save change
        await page.click('#mDeed'); await page.wait_for_timeout(500)
        check('See deed! starts the deed cutscene', await page.evaluate("HB.Game.scr")=='cut')
        for _ in range(12):
            if await page.query_selector('.deed'): break
            await page.click('#cut'); await page.wait_for_timeout(250)
        await page.wait_for_timeout(1800); await page.screenshot(path=SH+'/24_deed_replay.png')
        r=await page.evaluate("({sign:!!document.querySelector('#dSign'),back:!!document.querySelector('#dBack')})")
        check('deed replay offers "Back to the museum" and skips initials', r['back'] and not r['sign'], r)
        await page.click('#dBack'); await page.wait_for_timeout(500)
        r=await page.evaluate("({scr:HB.Game.scr,ini:HB.UI.modalOpen&&!!document.querySelector('#mbox .initials'),modal:HB.UI.modalOpen,deeds:JSON.stringify(HB.Game.prof.deeds)})")
        check('deed replay returns to the museum, no initials prompt, deeds unchanged', r['scr']=='museum' and not r['ini'] and not r['modal'] and r['deeds']==DEED, r)
        await page.click('#mKey'); await page.wait_for_timeout(500)
        check('Golden Key button starts the golden key cutscene', await page.evaluate("HB.Game.scr")=='cut')
        await page.wait_for_timeout(1500); await page.screenshot(path=SH+'/25_goldenkey_replay.png')
        for _ in range(14):
            if await page.evaluate("HB.Game.scr")!='cut': break
            await page.click('#cut'); await page.wait_for_timeout(220)
        check('golden key replay ends back in the museum (not the world hall)', await page.evaluate("HB.Game.scr")=='museum')
        await page.click('#mDeed'); await page.wait_for_timeout(400); await page.click('#cutExit'); await page.wait_for_timeout(400)
        check('the replay "Back to museum" button exits a cutscene early', await page.evaluate("HB.Game.scr")=='museum')
        check('replays did not touch save slots or high scores', await page.evaluate(LS)==LS0 and await page.evaluate("JSON.stringify(HB.Game.prof.deeds)")==DEED)
        # leave curator mode: everything back exactly as before
        await page.keyboard.type('museum',delay=40); await page.wait_for_timeout(500)
        r=await page.evaluate("""()=>({on:HB.Game.cheatOn,frozen:HB.Store.frozen,prof:JSON.stringify(HB.Game.prof),scr:HB.Game.scr,badge:!!document.querySelector('#cheatBadge'),
          toast:(document.querySelector('#stoast')||{innerText:''}).innerText})""")
        check('typing "museum" again turns Curator mode OFF with a toast', (not r['on']) and (not r['frozen']) and 'Curator mode OFF' in r['toast'] and not r['badge'], r)
        dif=[k for k in json.loads(PRE['prof']) if json.loads(PRE['prof'])[k]!=json.loads(r['prof']).get(k)]
        check('leaving curator mode restores the exact pre-cheat profile (locks, deeds, exhibits)', r['prof']==PRE['prof'] and r['scr']=='levels', (dif,r['scr']))
        check('leaving curator mode still left the save slots and high scores untouched', await page.evaluate(LS)==LS0)
        await page.evaluate("HB.Game.openMuseum(1,'levels')"); await page.wait_for_timeout(300)
        check('after leaving curator mode See deed! is hidden again for unearned museums', not await page.query_selector('#mDeed') and not await page.query_selector('#mKey'))
        await page.evaluate("HB.Game.levels()"); await page.wait_for_timeout(200)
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
        # normal play (no cheat): earned deed + golden key can be replayed from the museums without side effects
        await page.evaluate("HB.Game.levels()"); await page.wait_for_timeout(200)
        LS1=await page.evaluate(LS); P1=await page.evaluate("JSON.stringify(HB.Game.prof)")
        await page.evaluate("HB.Game.openMuseum(4,'levels')"); await page.wait_for_timeout(400)
        r=await page.evaluate("({deed:!!document.querySelector('#mDeed'),key:!!document.querySelector('#mKey'),cheat:HB.Game.cheatOn})")
        check('normal play: Greece museum shows See deed! and Golden Key once both are earned', r['deed'] and r['key'] and not r['cheat'], r)
        await page.evaluate("HB.Game.openMuseum(0,'levels')"); await page.wait_for_timeout(300)
        r=await page.evaluate("({deed:!!document.querySelector('#mDeed'),key:!!document.querySelector('#mKey')})")
        check('normal play: other museums show See deed! but not Golden Key', r['deed'] and not r['key'], r)
        await page.click('#mDeed'); await page.wait_for_timeout(400)
        for _ in range(12):
            if await page.query_selector('.deed'): break
            await page.click('#cut'); await page.wait_for_timeout(220)
        await page.wait_for_timeout(1700); await page.screenshot(path=SH+'/26_deed_replay_normal.png')
        await page.click('#dBack'); await page.wait_for_timeout(400)
        check('normal-play deed replay: back in museum, no initials, nothing saved or scored', await page.evaluate("HB.Game.scr")=='museum' and not await page.evaluate("HB.UI.modalOpen&&!!document.querySelector('#mbox .initials')") and await page.evaluate(LS)==LS1 and await page.evaluate("JSON.stringify(HB.Game.prof)")==P1)
        await page.evaluate("HB.Game.openMuseum(4,'levels')"); await page.wait_for_timeout(400)
        await page.click('#mKey'); await page.wait_for_timeout(400)
        for _ in range(14):
            if await page.evaluate("HB.Game.scr")!='cut': break
            await page.click('#cut'); await page.wait_for_timeout(220)
        check('normal-play golden key replay returns to the museum, nothing saved or scored', await page.evaluate("HB.Game.scr")=='museum' and await page.evaluate(LS)==LS1 and await page.evaluate("JSON.stringify(HB.Game.prof)")==P1)
        # curator mode from a bare title screen (no profile) and from inside a dig
        ctx2=await b.new_context(viewport={'width':1920,'height':1080}); pg2=await ctx2.new_page(); errs2=[]
        pg2.on('pageerror',lambda e: errs2.append(str(e)))
        await pg2.goto(URL); await pg2.wait_for_function('window.__ready===true',timeout=60000); await pg2.click('#boot'); await pg2.wait_for_timeout(1200)
        await pg2.keyboard.type('museum',delay=40); await pg2.wait_for_timeout(500)
        r=await pg2.evaluate("""()=>({on:HB.Game.cheatOn,scr:HB.Game.scr,un:Object.values(HB.Game.prof.unlocked).every(Boolean),keys:Object.keys(localStorage).filter(k=>k.startsWith('harbur_slot')||k==='harbur_scores')})""")
        check('curator mode works from the title screen with no save at all and writes nothing', r['on'] and r['scr']=='levels' and r['un'] and not r['keys'], r)
        await pg2.keyboard.type('museum',delay=40); await pg2.wait_for_timeout(500)
        r=await pg2.evaluate("({on:HB.Game.cheatOn,scr:HB.Game.scr,prof:HB.Game.prof})")
        check('curator mode off returns to the title screen when there was no game', (not r['on']) and r['scr']=='title' and r['prof'] is None, r)
        await pg2.evaluate("HB.newGame(1,'kai');HB.Game.prof.seenTut=true;HB.Game.enterLevel(0);HB.UI.close()"); await pg2.wait_for_timeout(1500)
        D0=await pg2.evaluate("(()=>{const D=HB.Dig,x=70,y=D.surf[x];for(let k=0;k<3;k++)D.tiles[(y+k)*360+x]=1;HB.tp(60,D.surf[60]);for(let i=0;i<30;i++)D.updatePlayer(1/60);return{t:rleEnc(D.tiles),x:D.p.x,y:D.p.y}})()")
        LS2=await pg2.evaluate(LS)
        await pg2.keyboard.type('museum',delay=40); await pg2.wait_for_timeout(500)
        check('curator mode from inside a dig opens the level list', await pg2.evaluate("HB.Game.cheatOn&&HB.Game.scr")=='levels')
        await pg2.keyboard.type('museum',delay=40); await pg2.wait_for_timeout(900)
        r=await pg2.evaluate("({scr:HB.Game.scr,on:HB.Game.cheatOn,t:rleEnc(HB.Dig.tiles),x:HB.Dig.p.x})")
        check('curator mode off returns to the same dig: same tiles and player position', (not r['on']) and r['scr']=='dig' and r['t']==D0['t'] and abs(r['x']-D0['x'])<2, (r['scr'],r['on'],abs(r['x']-D0['x'])))
        check('no JS errors in the curator-mode sessions', not errs2, errs2[:3])
        await ctx2.close()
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
              const z1080=1080/(32*15.5),z768=768/(32*15.5);
              const floating=feet.filter(p=>p.maxG-p.minG>0||p.sink*z1080<8||p.sink*z768<8);
              const spawnX=20*32,spawnOK=Math.abs((G.prof.levels[HB.LEVELS[li].id].px||D.p.x)-spawnX)<1?null:D.p.x;
              // fresh spawn sits on the pad
              const spawnY=Math.abs(D.p.y-D.groundY(D.p.x));
              const tx=8,ty=D.surf[8],before=D.tileAt(tx,ty);
              HB.tp(tx,ty);HB.aim(tx,ty);G.setTool('shovel');HB.digFor(2);
              // independent pixel audit: draw every prop with the production routine on a known ground line; any column of its base
              // (lowest 15% of the drawn height) whose bottom edge ends ABOVE the ground line is a floating foot.
              const audit=CAMP_PROPS.map(pr=>{const Ly=D.propLayout(pr),Wc=Math.ceil(pr.w+160),Hc=Math.ceil(Ly.h+80),cv=document.createElement('canvas');cv.width=Wc;cv.height=Hc;const c=cv.getContext('2d');
                const contact=Ly.h+10;c.translate(Wc/2-pr.x,0);Render.propDraw(c,pr,contact);const line=contact-HB.PROP_SINK;
                const d=c.getImageData(0,0,Wc,Hc).data,bot=new Array(Wc).fill(-1);let top=Hc,deep=-1;
                for(let x=0;x<Wc;x++)for(let y=Hc-1;y>=0;y--){if(d[(y*Wc+x)*4+3]>160){bot[x]=y;if(y>deep)deep=y;break}}
                for(let x=0;x<Wc;x++)for(let y=0;y<Hc;y++){if(d[(y*Wc+x)*4+3]>160){if(y<top)top=y;break}}
                const band=deep-0.15*(deep-top);let gap=0,cols=0;for(let x=0;x<Wc;x++)if(bot[x]>=band){cols++;gap=Math.max(gap,line-bot[x])}
                return{n:pr.n,gap:+gap.toFixed(2),cols}});
              return{name:HB.LEVELS[li].id,uneven,floating,feet,audit,spawnY,before,after:D.tileAt(tx,ty),pad:D.campPad(tx,ty)}}""", li)
            camp_reports.append(r)
            check(f'{name} camp pad is flat (slopes start after the equipment)', not r['uneven'], r['uneven'][:8] if r['uneven'] else '')
            check(f'{name} every camp prop sits on flat ground, planted >=8px below the ground line (1080p and 768p)', not r['floating'], r['floating'] or [ {k:p[k] for k in ('n','sink','bury','minG','maxG')} for p in r['feet'] ])
            check(f'{name} no prop is buried more than 40% of its height', all(p['bury']<=p['h']*0.4 for p in r['feet']), [(p['n'],round(p['bury'],1),round(p['h'],1)) for p in r['feet']])
            check(f'{name} pixel audit: no foot/leg/wheel/post ends above the ground line (every base column reaches it)', all(a['gap']<=1.5 for a in r['audit']), r['audit'])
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
