"""Build a quiet hypsometric basemap from real Mapzen Terrarium elevation tiles.
Requires numpy and Pillow. Cached source tiles are not part of the deployment.
Usage: python build-relief.py /absolute/cache/path
"""
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor, as_completed
from urllib.request import urlopen
import json, math, sys, time
import numpy as np
from PIL import Image

ROOT=Path(__file__).resolve().parents[1]
CACHE=Path(sys.argv[1]);CACHE.mkdir(parents=True,exist_ok=True)
OUT=ROOT/'dist/assets';OUT.mkdir(exist_ok=True)
SETS=[('relief-china',6,44,56,19,29),('relief-jingjin',9,419,424,191,196)]
STOPS=np.array([0,200,500,1000,2000,3000,4000,5000,6000,7500],dtype=float)
COLORS=np.array([[207,220,192],[218,224,192],[226,222,192],[223,210,173],[213,193,151],[199,173,140],[191,162,134],[211,199,178],[231,225,212],[245,242,232]],dtype=float)

def tile(z,x,y):
    p=CACHE/f'{z}-{x}-{y}.png'
    if not p.exists():
        for attempt in range(3):
            try:
                with urlopen(f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png',timeout=40) as r:content=r.read()
                from io import BytesIO
                im=Image.open(BytesIO(content));im.verify()
                p.write_bytes(content);break
            except Exception:
                if attempt==2:raise
                time.sleep(attempt+1)
    a=np.asarray(Image.open(p).convert('RGB'),dtype=np.float32)
    assert a.shape==(256,256,3)
    return x,y,a[:,:,0]*256+a[:,:,1]+a[:,:,2]/256-32768

def lon(x,z):return x/(2**z)*360-180
def lat(y,z):return math.degrees(math.atan(math.sinh(math.pi*(1-2*y/(2**z)))))
metadata=[]
for name,z,x0,x1,y0,y1 in SETS:
    h=(y1-y0+1)*256;w=(x1-x0+1)*256;dem=np.zeros((h,w),np.float32)
    tasks=[(z,x,y) for y in range(y0,y1+1) for x in range(x0,x1+1)]
    with ThreadPoolExecutor(max_workers=10) as pool:
        futures=[pool.submit(tile,*t) for t in tasks]
        for i,f in enumerate(as_completed(futures)):
            x,y,a=f.result();dem[(y-y0)*256:(y-y0+1)*256,(x-x0)*256:(x-x0+1)*256]=a
            if (i+1)%30==0 or i==len(tasks)-1:print(name,'downloaded',i+1,'/',len(tasks),flush=True)
    # Decode first, shade the continuous DEM; never derive height from a picture.
    north,south=lat(y0,z),lat(y1+1,z)
    rows=np.arange(h)+y0*256+.5
    lats=np.arctan(np.sinh(math.pi*(1-2*rows/(2**z*256))))
    meters=(40075016.686/(2**z*256))*np.cos(lats)[:,None]
    gy,gx=np.gradient(dem);gx=gx/meters*1.8;gy=gy/meters*1.8
    denom=np.sqrt(1+gx*gx+gy*gy)
    # North-west illumination, 45-degree sun; restrained shadows protect overlays.
    light=(-gx*(-.5)-gy*(-.5)+.70710678)/denom
    shade=np.clip(.85+.20*light,.78,1.055)
    heights=np.maximum(0,dem)
    rgb=np.stack([np.interp(heights,STOPS,COLORS[:,c]) for c in range(3)],axis=-1)
    rgb=np.clip(rgb*shade[:,:,None],0,255).astype(np.uint8)
    alpha=np.full((h,w),255,dtype=np.uint8)
    if name.endswith('jingjin'):
        # Blend detailed terrain gently into the national surface at the edge.
        edge=np.minimum(np.minimum(np.arange(w)[None,:],w-1-np.arange(w)[None,:]),np.minimum(np.arange(h)[:,None],h-1-np.arange(h)[:,None]))
        alpha=(np.clip(edge/90,0,1)*255).astype(np.uint8)
    image=Image.fromarray(np.dstack([rgb,alpha]),'RGBA')
    file=name+'.webp';image.save(OUT/file,format='WEBP',quality=90,method=6)
    metadata.append({'file':file,'bounds':[[lon(x0,z),north],[lon(x1+1,z),south]],'zoom':z,'pixels':[w,h]})
    np.save(CACHE/(name+'-dem.npy'),dem)
    print(name,'rendered',w,h,'bytes',(OUT/file).stat().st_size,flush=True)
(OUT/'relief.js').write_text('/* Real elevation; see TERRAIN_ATTRIBUTION.md. */\nwindow.ATLAS_RELIEF='+json.dumps(metadata,separators=(',',':'))+';\n')
print('Relief complete.',flush=True)
