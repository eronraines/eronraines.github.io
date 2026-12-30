import sys,json,subprocess,urllib.parse,os
from concurrent.futures import ThreadPoolExecutor
w,s,e,n=map(float,sys.argv[1:5]); tag=sys.argv[5]
u="https://tnmaccess.nationalmap.gov/api/v1/products?bbox=%s,%s,%s,%s&datasets=%s&max=300&outputFormat=JSON"%(w,s,e,n,urllib.parse.quote("Lidar Point Cloud (LPC)"))
d=None
for t in range(5):
    try: d=json.loads(subprocess.run(['curl','-s','-m','90',u],capture_output=True).stdout); break
    except Exception: pass
it=[i for i in d['items'] if 'MEMPHIS_2011' in i['title']]; print(tag,len(it),'tiles',flush=True); os.makedirs(tag,exist_ok=True)
def get(i):
    f=tag+'/'+i['downloadURL'].split('/')[-1]
    for t in range(3):
        if os.path.exists(f+'.ok'): break
        r=subprocess.run(['curl','-s','-f','-m','1500','-C','-','-o',f,i['downloadURL']])
        if r.returncode==0: open(f+'.ok','w').close()
    print(f,os.path.getsize(f),os.path.exists(f+'.ok'),flush=True)
with ThreadPoolExecutor(5) as ex: list(ex.map(get,it))
print('DONE',tag)
