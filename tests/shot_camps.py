"""Surface camp screenshots at 1920x1080 for all 5 dig sites."""
import asyncio, os
from playwright.async_api import async_playwright
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL='file://'+os.path.join(R,'har-bur-archaeologist.html')
SH=os.path.join(R,'shots')
HEROES=['liam','kai','meilin','zaid','elena']
NAMES=['meso','egypt','india','china','greece']
async def main():
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
    pg=await b.new_page(viewport={'width':1920,'height':1080})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)))
    await pg.goto(URL);await pg.wait_for_function('window.__ready===true',timeout=60000);await pg.click('#boot')
    for li,(hero,name) in enumerate(zip(HEROES,NAMES)):
      await pg.evaluate(f"HB.newGame(2,'{hero}');HB.Game.prof.seenTut=true;HB.Game.enterLevel({li});HB.UI.close()")
      await pg.wait_for_timeout(200)
      # stand by the tent, camera framed to show sign through tripod (the span that used to float)
      await pg.evaluate("""(()=>{const D=HB.Dig;HB.tp(28,D.surf[28]);D.p.face=1;D.p.vx=0;D.cam.x=22*32;D.cam.y=D.p.y-38.4;D.cam.shake=0;
        document.querySelectorAll('.lvCard').forEach(e=>e.remove())})()""")
      await pg.wait_for_timeout(500)
      path=f'{SH}/g4_camp_{name}.png'
      await pg.screenshot(path=path)
      print('wrote',path)
    print('errors:',errs);await b.close()
asyncio.run(main())
