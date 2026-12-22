# Cedar Creek's logs (textures/cedar_log*.jpg, js/cedarart.js log): seven logs of Poly Haven's photo-scanned wood_trunk_wall
# laid as bands across the picture, one log to a band. python3 tools/cedar_logs.py <folder with its 1k diff, nor_gl, rough jpgs>
import os,sys
import numpy as np
from PIL import Image
P=sys.argv[1]+'/wood_trunk_wall_';O=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','textures','cedar_log')
seam=[0,136,295,431,575,723,870,1024]
d=np.asarray(Image.open(P+'diff_1k.jpg').convert('RGB')).astype(float)/255
n=np.asarray(Image.open(P+'nor_gl_1k.jpg').convert('RGB')).astype(float)/127.5-1
r=np.asarray(Image.open(P+'rough_1k.jpg').convert('L'))
H=1024//7
def bands(a,f=lambda b:b):
    out=[]
    for i in range(7):
        b=f(a[:,seam[i]+5:seam[i+1]-5])
        out.append(b)
    return out
def flat(b):  # take the log's own roundness out: the game's logs are round
    b=b.copy();b[...,0]-=b[...,0].mean(0,keepdims=True);b[...,1]-=b[...,1].mean()
    b[...,2]=np.sqrt(np.clip(1-b[...,0]**2-b[...,1]**2,.05,1));return b
def grade(b):
    l=b**2.2; m=l.mean((0,1)); g=l.mean(-1,keepdims=True)
    l=l/m.mean()*np.array([.155,.098,.058])*.6*(m/m.mean())**.25*1.18+l*1.5*.4*np.array([1.15,.95,.8])
    return np.clip(l,0,1)**(1/2.2)
def pack(bs,ch):
    im=np.zeros((1024,1024,ch) if ch>1 else (1024,1024),np.uint8);y=0
    for i,b in enumerate(bs):
        h=[146,146,146,147,146,147,146][i]
        t=Image.fromarray(b).transpose(Image.ROTATE_90).resize((1024,h),Image.LANCZOS)
        im[y:y+h]=np.asarray(t);y+=h
    return Image.fromarray(im)
u8=lambda a:np.clip(a*255,0,255).astype(np.uint8)
D=pack([u8(b) for b in bands(d,grade)],3);D.save(O+'.jpg',quality=88)
# turning the picture 90 degrees counterclockwise turns its x slope into y, and its y slope into -x
def rot(b):
    b=flat(b);return np.stack([-b[...,1],b[...,0],b[...,2]],-1)
N=pack([u8((rot(b)+1)/2) for b in bands(n)],3);N.save(O+'_n.jpg',quality=88)
pack(bands(r),1).save(O+'_r.jpg',quality=82)
