import json,glob,sys,numpy as np
from PIL import Image
d=f'out/pix-{sys.argv[1]}/'; bad=0; n=0; fewest=1
for f in glob.glob(d+'*.json'):
    for j in json.load(open(f)):
        a,b=[np.asarray(Image.open(d+j['name']+f'-{i}.png').convert('L'),float) for i in (0,1)]
        H,W=a.shape; R=9; good=rev=0
        def cut(m,x,y):
            x=int(round(x)); y=int(round(y))
            return m[y-R:y+R+1,x-R:x+R+1] if R<=x<W-R and R<=y<H-R else None
        def ncc(p,q):
            p=p-p.mean(); q=q-q.mean(); k=np.sqrt((p*p).sum()*(q*q).sum()); return (p*q).sum()/k if k>200 else None
        for x,y,qx,qy,wx,wy in j['pts']:
            if np.hypot(qx-x,qy-y)<4: continue
            p,q,w=cut(a,x,y),cut(b,qx,qy),cut(b,wx,wy)
            if p is None or q is None or w is None or p.std()<2: continue
            g,r=ncc(p,q),ncc(p,w)
            if g is None or r is None or max(g,r)<.6 or abs(g-r)<.2: continue
            good+=g>r; rev+=r>g
        t=good+rev
        if t<8: print('few marks',j['name'],good,rev); continue
        if len(sys.argv)>2: print(j['name'],good,rev)
        n+=1; share=good/t; fewest=min(fewest,share)
        if share<.6: bad+=1
print(sys.argv[1],'scenes',n,'going the wrong way',bad,'lowest share of marks that go the right way',round(fewest,2))
