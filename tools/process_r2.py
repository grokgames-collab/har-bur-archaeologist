#!/usr/bin/env python3
"""Round-2 assets: hero sprite strips, tool icons, camp props, terrain swatches."""
import numpy as np, json, os
from PIL import Image, ImageFilter
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
G=lambda f: os.path.join(R,'gen',f)
os.makedirs(os.path.join(R,'assets','spr'),exist_ok=True)
def key(im):
    a=np.asarray(im.convert('RGB')).astype(np.float32); r,g,b=a[...,0],a[...,1],a[...,2]
    bg=(g<0.5*r)&(b>0.42*r)&(b>g+45)&(r>90)
    # soft edge: partial magenta-ness
    m=np.clip(((np.minimum(r,b)-g)-25)/60,0,1)*( (b>0.35*r) & (r>70) )
    alpha=1-np.maximum(bg.astype(np.float32),m)
    al=Image.fromarray((alpha*255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(.6))
    alpha=np.asarray(al).astype(np.float32)/255
    # despill near edges
    band=np.asarray(Image.fromarray(((alpha<.99)*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(7)))>0
    mn=np.minimum(r,b); sp=np.clip(mn-g,0,None)*band
    r2=r-sp*.9; b2=b-sp*.9
    out=np.dstack([r2,g,b2,alpha*255]).clip(0,255).astype(np.uint8)
    return Image.fromarray(out,'RGBA')
def cells(im,cols,rows):
    W,H=im.size; cw,ch=W/cols,H/rows
    return [im.crop((int(c*cw),int(r*ch),int((c+1)*cw),int((r+1)*ch))) for r in range(rows) for c in range(cols)]
meta={}
heroes=['amara','kenji','sofia','liam','priya','zaid','elena','malik','meilin','kai']
CS=200
for h in ([] if os.environ.get('TER_ONLY') else heroes):
    im=Image.open(G(f'sp_{h}.jpg')).convert('RGB').resize((1024,768))
    fr=[key(c) for c in cells(im,4,3)]
    strip=Image.new('RGBA',(CS*12,CS),(0,0,0,0)); info=[]
    for i,f in enumerate(fr):
        a=np.asarray(f)[...,3]; ys,xs=np.where(a>40)
        # drop tiny specks: use bbox of main mass
        bot=int(np.percentile(ys,99.7)) if len(ys) else 255
        top=int(ys.min()) if len(ys) else 0
        f2=f.resize((CS,CS),Image.LANCZOS); strip.paste(f2,(i*CS,0))
        # head anchor: centroid x of the top 22% of the figure
        sel=ys<top+(bot-top)*.22; hx=float(xs[sel].mean()) if sel.any() else 128
        info.append([round(bot*CS/256,1),round(top*CS/256,1),round(hx*CS/256,1)])
    strip.save(os.path.join(R,'assets','spr',f'hero_{h}.webp'),quality=86,method=6)
    meta[h]=info
if meta: json.dump(meta,open(os.path.join(R,'src','sprmeta.json'),'w'))
# tools
names=['pick','shovel','trowel','brush','lamp','compass','journal','crate','loupe']
for n,c in ([] if os.environ.get('TER_ONLY') else zip(names,cells(Image.open(G('tools.jpg')).convert('RGB').resize((1023,1023)),3,3))):
    k=key(c); bb=k.getbbox(); k=k.crop(bb); k.thumbnail((200,200),Image.LANCZOS)
    k.save(os.path.join(R,'assets','spr',f'tool_{n}.webp'),quality=88,method=6)
pn=['museum','supply','crates','sieve','lamppost','sign','barrow','tripod','barrels']
for n,c in ([] if os.environ.get('TER_ONLY') else zip(pn,cells(Image.open(G('props.jpg')).convert('RGB').resize((1023,1023)),3,3))):
    k=key(c); bb=k.getbbox(); k=k.crop(bb); k.thumbnail((420,420),Image.LANCZOS)
    k.save(os.path.join(R,'assets','spr',f'prop_{n}.webp'),quality=84,method=6)
for lv in ['meso','egypt','india','china','greece']:
    for i,c in enumerate(cells(Image.open(G(f'ter_{lv}.jpg')).convert('RGB').resize((1023,1023)),3,3)):
        w,h=c.size; c=c.crop((10,10,w-10,h-10)).resize((256,256),Image.LANCZOS)
        a=np.asarray(c).astype(np.float32);b=np.roll(np.roll(a,128,0),128,1)
        yy,xx=np.mgrid[0:256,0:256];d=np.minimum(np.minimum(xx,255-xx),np.minimum(yy,255-yy))/128.0
        w=np.clip((d-0.08)/0.5,0,1)[...,None];w=w*w*(3-2*w)
        c=Image.fromarray((a*w+b*(1-w)).clip(0,255).astype(np.uint8))
        c.save(os.path.join(R,'assets','spr',f'ter_{lv}_{i}.webp'),quality=80,method=6)
print('ok')
