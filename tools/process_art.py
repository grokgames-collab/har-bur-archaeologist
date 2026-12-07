from PIL import Image, ImageFilter
import numpy as np, os, glob
G='gen'; A='assets/art'; S='assets/scn'
n=0
for k in range(17):
    im=Image.open(f'{G}/sheet{k:02d}.jpg').convert('RGB'); W,H=im.size
    arr=np.asarray(im).astype(np.int16)
    for r in range(3):
        for c in range(3):
            idx=k*9+r*3+c
            if idx>=153: continue
            x0=int(c*W/3)+6; x1=int((c+1)*W/3)-6; y0=int(r*H/3)+6; y1=int((r+1)*H/3)-6
            cell=arr[y0:y1,x0:x1]
            # bg estimate: median of border pixels
            border=np.concatenate([cell[:4].reshape(-1,3),cell[-4:].reshape(-1,3),cell[:,:4].reshape(-1,3),cell[:,-4:].reshape(-1,3)])
            bg=np.median(border,axis=0)
            d=np.abs(cell-bg).max(axis=2).astype(np.float32)
            a=np.clip((d-9)/22.0,0,1)
            am=Image.fromarray((a*255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))
            a=np.asarray(am).astype(np.float32)/255
            # kill grid lines near edges
            a[:3,:]=0;a[-3:,:]=0;a[:,:3]=0;a[:,-3:]=0
            ys,xs=np.where(a>0.25)
            if len(xs)==0: print('EMPTY',idx); continue
            bx0,bx1,by0,by1=max(xs.min()-4,0),min(xs.max()+5,cell.shape[1]),max(ys.min()-4,0),min(ys.max()+5,cell.shape[0])
            rgba=np.dstack([cell.astype(np.uint8),(a*255).astype(np.uint8)])[by0:by1,bx0:bx1]
            o=Image.fromarray(rgba,'RGBA'); o.thumbnail((240,240),Image.LANCZOS)
            o.save(f'{A}/a{idx:03d}.webp','WEBP',quality=80,method=6); n+=1
print('artifacts',n)
for f in glob.glob(f'{G}/*.jpg'):
    b=os.path.basename(f)[:-4]
    if b.startswith('sheet'): continue
    im=Image.open(f).convert('RGB')
    if b.startswith('p_'): im=im.resize((480,640),Image.LANCZOS); q=78
    else: q=74
    im.save(f'{S}/{b}.webp','WEBP',quality=q,method=6)
tot=sum(os.path.getsize(p) for p in glob.glob(A+'/*')+glob.glob(S+'/*'))
print('total KB',tot//1024, 'art KB', sum(os.path.getsize(p) for p in glob.glob(A+'/*'))//1024)
