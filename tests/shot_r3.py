"""1920x1080 shots: camps (Greece, Mesopotamia), mid-air jump, proximity warning."""
import asyncio, os
from playwright.async_api import async_playwright
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL='file://'+os.path.join(R,'har-bur-archaeologist.html')
SH=os.path.join(R,'shots')
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
    pg=await b.new_page(viewport={'width':1920,'height':1080})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
    await pg.goto(URL);await pg.wait_for_function('window.__ready===true',timeout=60000);await pg.click('#boot')
    # --- Greece camp ---
    await pg.evaluate("HB.newGame(2,'elena');HB.Game.prof.seenTut=true;HB.Game.enterLevel(4);HB.UI.close()")
    await pg.wait_for_timeout(400)
    await pg.evaluate("""(()=>{const D=HB.Dig;HB.tp(28,D.surf[28]);D.p.face=1;D.p.vx=0;D.cam.x=22*32;D.cam.y=D.p.y-38.4;D.cam.shake=0;
      document.querySelectorAll('.lvCard').forEach(e=>e.remove())})()""")
    await pg.wait_for_timeout(500)
    await pg.screenshot(path=f'{SH}/g5_camp_greece.png');print('greece camp')
    # --- Mesopotamia camp ---
    await pg.evaluate("HB.newGame(2,'liam');HB.Game.prof.seenTut=true;HB.Game.enterLevel(0);HB.UI.close()")
    await pg.wait_for_timeout(400)
    await pg.evaluate("""(()=>{const D=HB.Dig;HB.tp(28,D.surf[28]);D.p.face=1;D.p.vx=0;D.cam.x=22*32;D.cam.y=D.p.y-38.4;D.cam.shake=0;
      document.querySelectorAll('.lvCard').forEach(e=>e.remove())})()""")
    await pg.wait_for_timeout(500)
    await pg.screenshot(path=f'{SH}/g5_camp_meso.png');print('meso camp')
    # --- mid-air jump on the flat camp pad, shadow pinned to the ground ---
    await pg.evaluate("""(()=>{const D=HB.Dig;D.paused=true;HB.tp(30,D.surf[30]);const gy=D.groundY(D.p.x);
      D.p.y=gy-60;D.p.vy=-120;D.p.vx=50;D.p.ground=false;D.p.face=1;
      D.cam.x=D.p.x;D.cam.y=gy-24;D.cam.shake=0;
      document.querySelectorAll('.lvCard').forEach(e=>e.remove())})()""")
    await pg.wait_for_timeout(200)
    await pg.screenshot(path=f'{SH}/g5_jump.png');print('jump', await pg.evaluate('(()=>{const s=HB.Dig.shadow();return {rise:s.rise,py:HB.Dig.p.y,sy:s.y,g:HB.Dig.p.ground,a:s.a}})()'))
    # --- proximity warning: compact tunnel 2 tiles from a buried artifact ---
    await pg.evaluate("""(()=>{const D=HB.Dig,W=360;D.paused=false;
      const a=D.st.arts.find(q=>q.s==='b'&&q.y>D.surf[q.x]+10&&q.x>80&&q.x<280);
      const x=a.x-2,y=a.y;
      // compact room: don't open a shaft to the sky
      for(let yy=y-2;yy<=y+1;yy++)for(let xx=x-8;xx<=x+0;xx++)if(!(xx===a.x&&yy===a.y))D.tiles[yy*W+xx]=1;
      D.tiles[(y+1)*W+(x-2)]=2;D.tiles[(y+1)*W+(x-1)]=2;D.tiles[(y+1)*W+x]=2;D.tiles[a.y*W+a.x]=2;
      D.st.lamps=[[x-5,y-1],[x-1,y-2]];
      HB.tp(x,y+1);D.p.face=1;D.p.vy=0;D.cam.x=D.p.x+20;D.cam.y=D.p.y-16;D.cam.shake=0;
      HB.Game.setTool('shovel');D.mouse.in=false;D.updateNear(0);
      document.querySelectorAll('.lvCard').forEach(e=>e.remove())})()""")
    await pg.wait_for_timeout(400)
    await pg.screenshot(path=f'{SH}/g5_near.png');print('near', await pg.evaluate('({on:HB.Dig.near.on,d:HB.Dig.near.d,cls:document.querySelector("#nearWarn").className})'))
    print('errors:',errs);await b.close()
asyncio.run(main())
