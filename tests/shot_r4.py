"""1920x1080 camp screenshots for all 5 sites: left half + right half of the camp, plus zoomed ground-line crops."""
import asyncio, os, sys
from playwright.async_api import async_playwright
from PIL import Image
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
URL='file://'+os.path.join(R,'har-bur-archaeologist.html')
SH=os.path.join(R,'shots')
HEROES=['liam','kai','meilin','zaid','elena']
NAMES=['meso','egypt','india','china','greece']
async def main(prefix):
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome')
    pg=await b.new_page(viewport={'width':1920,'height':1080})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
    await pg.goto(URL);await pg.wait_for_function('window.__ready===true',timeout=60000);await pg.click('#boot')
    for li,(hero,name) in enumerate(zip(HEROES,NAMES)):
      await pg.evaluate(f"HB.newGame(2,'{hero}');HB.Game.prof.seenTut=true;HB.Game.enterLevel({li});HB.UI.close()")
      await pg.wait_for_timeout(300)
      for part,cx in (('L',13),('R',28)):
        await pg.evaluate(f"""(()=>{{const D=HB.Dig;HB.tp({cx+2},D.surf[{cx}]);D.p.face=1;D.p.vx=0;D.keys={{}};D.cam.x={cx}*32;D.cam.y=D.p.y-38.4;D.cam.shake=0;D.mouse.in=false;
          document.querySelectorAll('.lvCard').forEach(e=>e.remove())}})()""")
        await pg.wait_for_timeout(450)
        path=f'{SH}/{prefix}_camp_{name}_{part}.png'
        await pg.screenshot(path=path)
        im=Image.open(path); w,h=im.size
        gy=await pg.evaluate("(()=>{const D=HB.Dig,z=D.cam.z;const H=Render.cv.height;const cy=Math.max(H/z/2,D.cam.y);return Math.round(H/2+(D.groundY(300)-cy)*z)})()")
        crop=im.crop((0,max(0,gy-230),w,min(h,gy+90)))
        crop=crop.resize((crop.width*1,crop.height*1)); crop.save(f'{SH}/{prefix}_zoom_{name}_{part}.png')
        print('wrote',path,'ground y',gy)
    print(name,'errors:',errs)
    await b.close()
asyncio.run(main(sys.argv[1] if len(sys.argv)>1 else 'g6'))
