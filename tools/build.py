#!/usr/bin/env python3
"""Inline everything (fonts, art, data, audio, code) into one self-contained HTML file."""
import base64, json, os, glob
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
S=lambda *p: os.path.join(R,*p)
def b64(p): return base64.b64encode(open(p,'rb').read()).decode()
fonts=[('Bungee','Bungee-Regular.ttf','400'),('Fredoka','Fredoka.ttf','300 700'),('Cinzel Decorative','Cinzel.ttf','700'),('Cinzel','CinzelReg.ttf','400 900')]
css=''.join(f"@font-face{{font-family:'{n}';src:url(data:font/ttf;base64,{b64(S('src',f))}) format('truetype');font-weight:{w};font-display:block}}\n" for n,f,w in fonts)
css+=open(S('src','style.css')).read()
img={}
for p in sorted(glob.glob(S('assets','art','*.webp'))+glob.glob(S('assets','scn','*.webp'))+glob.glob(S('assets','spr','*.webp'))):
    img[os.path.splitext(os.path.basename(p))[0]]='data:image/webp;base64,'+b64(p)
wm=open('/workspace/where-on-earth-is-brysa-melbey/js/worldmap.js').read() if os.path.exists('/workspace/where-on-earth-is-brysa-melbey/js/worldmap.js') else 'const WORLD_POLYS=[];'
wm=wm.replace('const WORLD_POLYS','window.WORLD_POLYS',1)
js_files=['audio.js','music_ext.js','data_meso_egypt.js','data_india_china.js','data_greece.js','core.js','world.js','render.js','ui.js','main.js']
js='window.SPRMETA='+open(S('src','sprmeta.json')).read()+';\n'+'\n'.join(open(S('src',f)).read() for f in js_files)
html=f"""<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Har-Bur Archaeologist</title>
<meta name="description" content="Har-Bur Archaeologist — dig up 150 real artifacts from Mesopotamia, Egypt, India, China and Greece, and build five museums.">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Ctext y='52' font-size='52'%3E%E2%9B%8F%3C/text%3E%3C/svg%3E">
<style>{css}</style></head><body>
<div id="stage">
<canvas id="game"></canvas>
<div id="boot" class="screen">{'{{TROWEL}}'}<div class="soc">THE HAR-BUR ARCHAEOLOGICAL SOCIETY<br>PRESENTS</div><div class="press">⛏️ Click anywhere to begin</div><div style="opacity:.55;font-size:14px">Best with sound on 🔊 · keyboard & mouse</div></div>
<div id="title" class="screen"></div><div id="slots" class="screen"></div><div id="heroes" class="screen"></div><div id="levels" class="screen"></div>
<div id="dig" class="screen" style="pointer-events:none"></div><div id="hud"></div>
<div id="museum" class="screen"></div><div id="cut" class="screen"></div><div id="scores" class="screen"></div><div id="world" class="screen"></div>
<div id="modal"><div class="mbox panel" id="mbox"></div></div>
</div>
<script>window.IMG={json.dumps(img,separators=(',',':'))};</script>
<script>{wm}</script>
<script>{js}</script>
</body></html>"""
trowel='<svg width="150" height="150" viewBox="0 0 120 120"><defs><linearGradient id="tg0" x1="0" x2="1"><stop offset="0" stop-color="#fff2b0"/><stop offset=".5" stop-color="#e3a63c"/><stop offset="1" stop-color="#9a5a12"/></linearGradient></defs><path d="M18 102 L44 76" stroke="#6b2e10" stroke-width="14" stroke-linecap="round"/><path d="M50 70 L104 14 L110 22 L58 78Z" fill="url(#tg0)" stroke="#5a3408" stroke-width="3"/><circle cx="96" cy="26" r="4" fill="#fff"/></svg>'
trowel=f'<img src="{img["tool_trowel"]}" style="width:170px;filter:drop-shadow(0 0 30px rgba(255,190,90,.6))" alt="">'
html=html.replace('{{TROWEL}}',trowel)
out=S('har-bur-archaeologist.html')
open(out,'w').write(html)
print(out, round(len(html)/1e6,2),'MB', len(img),'images')
