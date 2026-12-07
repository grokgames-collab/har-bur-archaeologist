import asyncio,sys,os
from playwright.async_api import async_playwright
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));URL='file://'+os.path.join(R,'har-bur-archaeologist.html');SH=os.path.join(R,'shots')
async def main(w,h,hero,tag):
  async with async_playwright() as p:
    b=await p.chromium.launch(executable_path='/usr/bin/google-chrome');pg=await b.new_page(viewport={'width':w,'height':h})
    errs=[];pg.on('pageerror',lambda e:errs.append(str(e)));pg.on('console',lambda m:errs.append(m.text) if m.type=='error' else None)
    await pg.goto(URL);await pg.wait_for_function('window.__ready===true',timeout=60000);await pg.click('#boot')
    await pg.evaluate(f"HB.newGame(2,'{hero}');HB.Game.prof.seenTut=true;HB.Game.enterLevel({sys.argv[4] if len(sys.argv)>4 else 0})");await pg.wait_for_timeout(4500)
    await pg.evaluate("(()=>{const D=HB.Dig;HB.tp(24,D.surf[24]);D.keys.KeyD=true})()");await pg.wait_for_timeout(700)
    await pg.mouse.move(w*0.62,h*0.66)
    await pg.screenshot(path=f'{SH}/g3_{tag}_surface.png')
    await pg.evaluate("HB.Dig.keys={}")
    # carve a lived-in excavation and stand in it digging
    await pg.evaluate("""(()=>{const D=HB.Dig,W=360;const x=70,y=D.surf[70]+12;for(let yy=D.surf[70];yy<=y;yy++)for(let xx=x-1;xx<=x;xx++)D.tiles[yy*W+xx]=1;
      for(let yy=y-2;yy<=y;yy++)for(let xx=x-14;xx<=x+9;xx++)D.tiles[yy*W+xx]=1;D.st.lamps.push([x-10,y-2],[x+6,y-2],[x,y-8]);HB.tp(x+8,y+1);D.p.face=1;HB.Game.setTool('pick');
      const a=D.st.arts[5];})()""")
    await pg.wait_for_timeout(1200)
    await pg.evaluate("(()=>{const D=HB.Dig;const x=Math.floor(D.p.x/32)+2,y=Math.floor(D.p.y/32)-1;D.cam.x=D.p.x+D.p.face*30;D.cam.y=D.p.y-38.4;HB.aim(x,y);D.mouse.down=true})()")
    await pg.wait_for_timeout(180);await pg.screenshot(path=f'{SH}/g3_{tag}_dig.png')
    await pg.evaluate("HB.Dig.mouse.down=false")
    # expose a real artifact and brush it
    await pg.evaluate("""(()=>{const D=HB.Dig,W=360,a=D.st.arts[7];for(let y=a.y-2;y<=a.y;y++)for(let x=a.x-5;x<=a.x-1;x++)D.tiles[y*W+x]=1;for(let x=a.x-6;x<=a.x;x++)D.tiles[(a.y+1)*W+x]=2;D.st.lamps.push([a.x-5,a.y-2]);
      HB.tp(a.x-2,a.y+1);D.p.face=1;D.cam.x=D.p.x+D.p.face*30;D.cam.y=D.p.y-38.4;a.s='e';HB.Game.setTool('brush');HB.aim(a.x,a.y);D.mouse.down=true;window.__a=a})()""")
    await pg.wait_for_timeout(700);await pg.screenshot(path=f'{SH}/g3_{tag}_brush.png')
    await pg.wait_for_timeout(2600);await pg.evaluate("HB.UI.close()");await pg.wait_for_timeout(300);await pg.screenshot(path=f'{SH}/g3_{tag}_cheer.png')
    print(tag,'errors:',errs);await b.close()
asyncio.run(main(int(sys.argv[1]),int(sys.argv[2]),sys.argv[3],sys.argv[5] if len(sys.argv)>5 else 'x'))
