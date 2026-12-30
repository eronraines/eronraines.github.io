# Old ground for one park: 2011 Memphis lidar ground points -> 1 m grid (TIN), on the UTM 16N grid of the 2017 USGS 1 m DEM.
# Then change = 2017 - 2011, kept as small tiles.
import sys,os,glob,json,subprocess,io,gzip,urllib.parse,numpy as np,laspy
from scipy.spatial import cKDTree
from scipy.interpolate import LinearNDInterpolator
from pyproj import Transformer
from PIL import Image
tag=sys.argv[1]; w,s,e,n=map(float,sys.argv[2:6]); out=sys.argv[6]
T=Transformer.from_crs(4326,26916,always_xy=True); xs,ys=T.transform([w,e,w,e],[s,s,n,n])
TS=512; x0=int(np.floor(min(xs)/TS))*TS; y0=int(np.floor(min(ys)/TS))*TS; x1=int(np.ceil(max(xs)/TS))*TS; y1=int(np.ceil(max(ys)/TS))*TS; nx=x1-x0; ny=y1-y0; print(tag,'grid',x0,y0,nx,ny,flush=True)
P=[]
for f in sorted(glob.glob(f'./{tag}/*.laz')):
    with laspy.open(f) as fh:
        crs=fh.header.parse_crs(); assert crs and crs.to_epsg()==26916,(f,crs); las=fh.read()
    g=np.asarray(las.classification)==2; x=np.asarray(las.x)[g]; y=np.asarray(las.y)[g]; z=np.asarray(las.z)[g]; k=(x>x0-30)&(x<x1+30)&(y>y0-30)&(y<y1+30); P.append(np.c_[x[k],y[k],z[k]]); print(os.path.basename(f),int(g.sum()),int(k.sum()),flush=True)
P=np.vstack(P); print('ground points',len(P),'per m2 %.2f'%(len(P)/(nx*ny)),flush=True)
old=np.full((ny,nx),np.nan,np.float32); gap=np.full((ny,nx),np.inf,np.float32)
B=256
bi=((P[:,0]-x0)//B).astype(int); bj=((P[:,1]-y0)//B).astype(int); order=np.lexsort((bi,bj)); P=P[order]; bi=bi[order]; bj=bj[order]; key=bj*100000+bi; uk,st=np.unique(key,return_index=True); en=np.r_[st[1:],len(P)]; BIN={int(k):(a,b) for k,a,b in zip(uk,st,en)}
tree=cKDTree(P[:,:2])
for j in range(0,ny,B):
    for i in range(0,nx,B):
        parts=[P[a:b] for dj in (-1,0,1) for di in (-1,0,1) for a,b in [BIN.get((j//B+dj)*100000+i//B+di,(0,0))]]; Q=np.vstack(parts)
        k=(Q[:,0]>x0+i-25)&(Q[:,0]<x0+i+B+25)&(Q[:,1]>y0+j-25)&(Q[:,1]<y0+j+B+25); Q=Q[k]
        gx,gy=np.meshgrid(x0+i+.5+np.arange(min(B,nx-i)),y0+j+.5+np.arange(min(B,ny-j)))
        gap[j:j+B,i:i+B]=tree.query(np.c_[gx.ravel(),gy.ravel()],workers=-1)[0].reshape(gx.shape)
        if len(Q)<4: continue
        try: old[j:j+B,i:i+B]=LinearNDInterpolator(Q[:,:2],Q[:,2])(gx,gy)
        except Exception as ex: print('block',i,j,ex)
old[gap>4]=np.nan     # no ground return within 4 m: not measured
# 2017 on the same cells, from the USGS service, that flight alone
U="https://elevation.nationalmap.gov/arcgis/rest/services/3DEPElevation/ImageServer/"
def allids():
    u=f"{U}query?geometry={x0},{y0},{x1},{y1}&geometryType=esriGeometryEnvelope&inSR=26916&spatialRel=esriSpatialRelIntersects&where=Name%3D%27TN_ShelbyCo_2017%27&outFields=OBJECTID&returnGeometry=false&f=json"
    for t in range(6):
        try: return sorted(f['attributes']['OBJECTID'] for f in json.loads(subprocess.run(['curl','-s','-m','90',u],capture_output=True).stdout)['features'])
        except Exception: pass
    return []
ALL=allids(); print('2017 rasters',len(ALL),flush=True)
new=np.full((ny,nx),np.nan,np.float32)
for j in range(0,ny,TS):
    for i in range(0,nx,TS):
        I=ALL
        if not I: print('no 2017 flight',i,j); continue
        mr=urllib.parse.quote(json.dumps({"mosaicMethod":"esriMosaicLockRaster","lockRasterIds":I}))
        u=f"{U}exportImage?bbox={x0+i},{y0+j},{x0+i+TS},{y0+j+TS}&bboxSR=26916&imageSR=26916&size={TS},{TS}&format=tiff&pixelType=F32&interpolation=RSP_BilinearInterpolation&mosaicRule={mr}&f=image"
        for t in range(6):
            try:
                z=np.array(Image.open(io.BytesIO(subprocess.run(['curl','-s','-m','120',u],capture_output=True).stdout))).astype(np.float32); assert z.shape==(TS,TS); break
            except Exception: z=None
        if z is None: print('2017 failed',i,j,flush=True); continue
        z[(z==0)|(z<-500)]=np.nan; new[j:j+TS,i:i+TS]=z[::-1]      # image row 0 is north
np.save(f'./{tag}_old.npy',old); np.save(f'./{tag}_new.npy',new)
dz=new-old; ok=np.isfinite(dz); print('cells with both %.1f%%'%(100*ok.mean()),'median %.3f'%np.median(dz[ok]),'spread %.3f'%(1.4826*np.median(np.abs(dz[ok]-np.median(dz[ok])))),flush=True)
# tiles: int8, 2 cm steps, -128 = not measured
os.makedirs(out,exist_ok=True); q=np.where(ok,np.clip(np.round(dz/0.02),-127,127),-128).astype(np.int8); have=[]; size=0
for j in range(0,ny,TS):
    for i in range(0,nx,TS):
        t=q[j:j+TS,i:i+TS]
        if (t!=-128).mean()<.02: continue
        name=f'{(x0+i)//TS}_{(y0+j)//TS}'; b=gzip.compress(t.tobytes(),9,mtime=0); open(f'{out}/{name}.bin','wb').write(b); have.append(name); size+=len(b)
print('tiles',len(have),'bytes',size); json.dump({'tag':tag,'have':have},open(f'./{tag}_tiles.json','w'))
