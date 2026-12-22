'turns the renders into the pictures the page loads'
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *;import numpy as np
def load(p):
    im=bpy.data.images.load(p);w,h=im.size;c=im.channels;d=np.empty(w*h*c,np.float32);im.pixels.foreach_get(d);bpy.data.images.remove(im);return d.reshape(h,w,c)[::-1]
def srgb(c):c=np.clip(c,0,1);return np.where(c<.0031308,c*12.92,1.055*np.maximum(c,1e-9)**(1/2.4)-.055)
def ppm(p,d):h,w=d.shape[:2];open(p,'wb').write(b'P6 %d %d 255\n'%(w,h)+(d*255+.5).clip(0,255).astype(np.uint8).tobytes())
def grow(d,n=14,edge=.97):
    'what stands before the sky gives its colour to the sky next to it, so no pale line shows along the roofs'
    a=d[...,3:4];c=np.where(a>.02,d[...,:3]/np.maximum(a,.02),0);k=(a[...,0]>edge);c=c*k[...,None]
    for _ in range(n):
        s=np.zeros_like(c);m=np.zeros(k.shape,np.float32)
        for dy,dx in((0,1),(0,-1),(1,0),(-1,0),(1,1),(1,-1),(-1,1),(-1,-1)):q=np.roll(k,(dy,dx),(0,1));s+=np.roll(c,(dy,dx),(0,1))*q[...,None];m+=q
        new=(~k)&(m>0);c[new]=s[new]/m[new][:,None];k=k|new
    return c
if __name__=='__main__':
    a=args();d=load(a['i']);k=float(a.get('k',1));m=a.get('m','sky')
    if m=='sky':
        c=np.maximum(d[...,:3]*k,0);l=(c*[.3,.59,.11]).sum(-1,keepdims=True);c=np.maximum(l+(c-l)*float(a.get('sat',1.)),0);h=c.shape[0];y=np.linspace(35,-1,h)[:,None,None];e=np.clip((y-float(a.get('d0',3)))/float(a.get('d1',22)),0,1);e=e*e*(3-2*e)*float(a.get('deep',0));c=c*(1-e*np.array([.62,.42,.08]))
        f=a.get('shade') # the darkest clouds glow blue rather than go black
        if f:
            f=np.array([float(v) for v in f.split(',')]);l=(c*[.3,.59,.11]).sum(-1,keepdims=True);c=c+f*np.exp(-l/.07)
        lift=float(a.get('lift',0))
        if lift: # a bright morning: the sky fills with light from above, the clouds keep their shapes
            v=np.clip((y-1)/14,0,1);v=v*v*(3-2*v);l_=lift*(np.array([.62,.50,.46])*(1-v)+np.array([.40,.52,.80])*v);c=np.where(c<1,1-(1-np.minimum(c,1))*(1-l_),c)
        for e in(1,3,6,10,15,22,30,34):
            r=int((35-e)/36*h);row=c[r-2:r+3];w=row.shape[1];print('el',e,[ [round(float(v),3) for v in np.median(row[:,int(w*(z+50)/100)-40:int(w*(z+50)/100)+40].reshape(-1,3),0)] for z in(-35,-15,5,25,40)])
        print('max',c.max(),np.percentile(c.max(-1),[50,90,99,99.9]))
    else:
        c=grow(d)*k if m!='raw' else d[...,:3]*k
        print('levels',np.percentile(c.max(-1),[5,50,90,99,99.9]).round(3))
        if m=='lamps':c=c/(1+c)
    ppm(a['o'],srgb(c))
