'the city of the page, built for Blender: the same boxes, with real facades'
from common import *
import numpy as np
S=10.
G=json.load(open(B+'city.json'))
def P(x,y,z):return np.stack([np.asarray(x)*S,-np.asarray(z)*S,np.asarray(y)*S],-1)
def mesh(name,v,f,mat,uv=None,at={},smooth=False):
    me=bpy.data.meshes.new(name);f=np.asarray(f,np.int32);n,k=f.shape;v=np.asarray(v,np.float32)
    me.vertices.add(len(v));me.vertices.foreach_set('co',v.ravel());me.loops.add(n*k);me.loops.foreach_set('vertex_index',f.ravel())
    me.polygons.add(n);me.polygons.foreach_set('loop_start',np.arange(n,dtype=np.int32)*k)
    if uv is not None:me.uv_layers.new(name='cell').uv.foreach_set('vector',np.asarray(uv,np.float32).ravel())
    for a,q in at.items():
        q=np.asarray(q,np.float32);d=me.attributes.new(a,'FLOAT_VECTOR' if q.ndim==2 else 'FLOAT','FACE').data;d.foreach_set('vector' if q.ndim==2 else 'value',q.ravel())
    me.polygons.foreach_set('use_smooth',np.full(n,smooth));me.update(calc_edges=True);me.validate();me.materials.append(mat)
    o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o);return o
def boxes(c,h,yaw=None):
    'corners of many boxes (centre, half size, turn about the upright axis), in Blender axes; six faces each'
    c=np.asarray(c,float);h=np.asarray(h,float);q=np.array([[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],float)
    v=q[None]*h[:,None]
    if yaw is not None:
        cs,sn=np.cos(yaw)[:,None],np.sin(yaw)[:,None];v=np.stack([v[...,0]*cs-v[...,1]*sn,v[...,0]*sn+v[...,1]*cs,v[...,2]],-1)
    v=(v+c[:,None]).reshape(-1,3);f=np.array([[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7],[4,5,6,7],[3,2,1,0]])
    return v,(f[None]+np.arange(len(c))[:,None,None]*8).reshape(-1,4)
def material(name):
    m=bpy.data.materials.new(name);m.use_nodes=True;m.node_tree.nodes.clear();n=N(m.node_tree);n.out=n.new('OutputMaterial');return m,n
def pbr(n,color,rough,metal=0,ior=1.5,normal=None,emit=None,strength=1,spec=.5):
    p=n.new('BsdfPrincipled');n.put(p.inputs['Base Color'],color if hasattr(color,'node') else (*color,1));n.put(p.inputs['Roughness'],rough);n.put(p.inputs['Metallic'],metal);n.put(p.inputs['IOR'],ior);p.inputs['Specular IOR Level'].default_value=spec
    if normal is not None:n.link(normal,p.inputs['Normal'])
    if emit is not None:n.put(p.inputs['Emission Color'],emit if hasattr(emit,'node') else (*emit,1));n.put(p.inputs['Emission Strength'],strength)
    return p.outputs[0]
def plain(name,color,rough=.6,metal=0,emit=None,strength=1):
    m,n=material(name);n.link(pbr(n,color,rough,metal,emit=emit,strength=strength),n.out.inputs[0]);return m
CELL={0:(.0165,.04),1:(.036,.031),2:(.031,.035),3:(.0155,.039),4:(.03,.038)}
def build(seed=7,lit=1.,glow=1.,cam=(-1.6,24.3)):
    r=np.random.default_rng(seed);box=np.array(G['boxes']).reshape(-1,12);faces=[];ov=[];roofs=[];plants=[];slabs=[];crowns=[];units=[]
    for b in box:
        x,z,hw,hd,y0,y1,yaw,i,look,share,tint,crown=b;cs,sn=math.cos(yaw),math.sin(yaw)
        if look==9:continue
        turn=lambda lx,lz:(x+lx*cs+lz*sn,z+lz*cs-lx*sn)
        rh=np.random.default_rng(int(i)*7919+3)
        if look==5:plants.append((x,z,hw,hd,y0,y1,yaw));continue
        soft=look>19;L=int(look-20) if soft else int(look);e=2/max((look%1)*10,1.) if soft else 0
        if soft: # an oval plan, as many narrow walls
            an=np.linspace(0,2*np.pi,41);cx,cz=np.sin(an),np.cos(an);px=np.abs(cx)**e*np.sign(cx)*hw;pz=np.abs(cz)**e*np.sign(cz)*hd;run=np.concatenate([[0],np.cumsum(np.hypot(np.diff(px),np.diff(pz)))])
            sides=[((px[k],pz[k]),(px[k+1],pz[k+1]),run[k],run[k+1],run[-1]) for k in range(40)];roofs.append(np.array([[*turn(px[k],pz[k]),y1] for k in range(40)]))
        else:
            c=[(-hw,hd),(hw,hd),(hw,-hd),(-hw,-hd)];sides=[(c[k],c[(k+1)%4],0,2*(hw if k%2==0 else hd),2*(hw if k%2==0 else hd)) for k in range(4)];roofs.append(np.array([[*turn(*q),y1] for q in c]))
        cw,ch=CELL[L];s=.9+.25*rh.random();cw*=s;ch*=s;ny=max(1,int((y1-y0)/ch+.5))
        for k,(p,q,a0,a1,full) in enumerate(sides):
            A,Bb=turn(*p),turn(*q);nx=(Bb[1]-A[1])*-1,(Bb[0]-A[0]) # outward normal in x,z
            nrm=np.array([-(Bb[1]-A[1]),(Bb[0]-A[0])]);nrm=nrm/np.hypot(*nrm);to=np.array([cam[0]-A[0],cam[1]-A[1]]);to=to/np.hypot(*to)
            seen=nrm@to>-.05;n=max(1,int(full/cw+.5));u0,u1=a0/full*n,a1/full*n
            faces.append((A,Bb,y0,y1,u0,u1,n,ny,L,int(i),share,tint,seen,k if not soft else 0,rh.integers(1e9)))
            if L==1 and seen and not soft and y1-y0>.35:
                for j in range(1,ny):slabs.append(((A[0]+Bb[0])/2+nrm[0]*.0075,(A[1]+Bb[1])/2+nrm[1]*.0075,(a1-a0)/2*(.97),.0075,y0+(y1-y0)*j/ny,math.atan2(-(Bb[1]-A[1]),Bb[0]-A[0])))
            if crown>.5 and seen:crowns.append(((A[0]+Bb[0])/2+nrm[0]*.002,(A[1]+Bb[1])/2+nrm[1]*.002,(a1-a0)/2,.002,y1-.02,math.atan2(-(Bb[1]-A[1]),Bb[0]-A[0]),int(i)%3))
        if y1-y0>.3 and not soft:
            for _ in range(rh.integers(1,4)):
                w=rh.uniform(.015,.05);ox,oz=rh.uniform(-.7,.7)*hw,rh.uniform(-.7,.7)*hd;units.append((*turn(ox,oz),w,w*rh.uniform(.5,1),y1,y1+rh.uniform(.015,.05),yaw))
    # one texel per window: what shines out of it, and how the pane hangs
    key={};W=4096;at=[0,0,0];place=[]
    for f in faces:
        k=(f[9],f[13],round(f[2],3),round(f[3],3),f[6]);n,ny=f[6],f[7]
        if k not in key:
            if at[0]+n>W:at=[0,at[1]+at[2],0]
            key[k]=(at[0],at[1]);at[0]+=n;at[2]=max(at[2],ny)
        place.append(key[k])
    H=int(math.ceil((at[1]+at[2])/256)*256);print('atlas',W,H,'faces',len(faces));E=np.zeros((H,W,4),np.float32);T=np.zeros((H,W,4),np.float32);done=set()
    warm=np.array([[1,.55,.22],[1,.66,.34],[1,.78,.52],[1,.88,.72],[.8,.92,1.]])
    for f,(ox,oy) in zip(faces,place):
        if (ox,oy) in done:continue
        done.add((ox,oy));n,ny,L,i,share,tint=f[6],f[7],f[8],f[9],f[10],f[11];q=np.random.default_rng(f[14]%100000+i*31)
        work=L in(0,3,4) or(L==2 and tint>.45);qq=np.random.default_rng(i*131+5);mood=qq.choice([.35,.7,1.,1.35],p=[.2,.3,.32,.18]);p=min(.9,share*lit*mood*(1.25 if work else 1.35))
        if work:
            z=int(q.integers(3,9));fl=q.random(ny)<.16;zone=np.repeat(q.random((ny,n//z+2)),z,1)[:,:n];on=(zone<p*(.6+.8*q.random((ny,1))))|(fl[:,None]&(q.random((ny,n))<.9));on&=q.random((ny,n))>.08
            t=q.choice([2,3,3,4],p=[.4,.3,.2,.1]);c=warm[np.clip(t+(q.random((ny,1))<.2)*1,0,4)]*np.ones((ny,n,1));br=np.exp(np.repeat(q.normal(-.9,.75,(ny,n//z+2)),z,1)[:,:n])*q.uniform(.7,1.3,(ny,n))*q.choice([1.,.55,1.5],p=[.6,.25,.15])
        else:
            on=q.random((ny,n))<p;c=warm[q.choice(5,(ny,n),p=[.34,.34,.18,.09,.05])];br=np.exp(q.normal(-.75,.95,(ny,n)))
            if L==1:solid=(np.arange(n)+q.integers(9))%q.integers(4,7)==0;on[:,solid]=False
        E[oy:oy+ny,ox:ox+n,:3]=c*(on*br)[...,None];E[oy:oy+ny,ox:ox+n,3]=np.where(q.random((ny,n))<(.35 if work else .5),q.uniform(.0,.75,(ny,n)),0)
        T[oy:oy+ny,ox:ox+n,0]=q.normal(0,.0045,(ny,n))+q.normal(0,.002,(1,n));T[oy:oy+ny,ox:ox+n,1]=q.normal(0,.0045,(ny,n));T[oy:oy+ny,ox:ox+n,2]=q.random((ny,n));T[oy:oy+ny,ox:ox+n,3]=1
        if L==1:T[oy:oy+ny,ox:ox+n,3]=~solid
    def image(name,d):
        im=bpy.data.images.new(name,W,H,alpha=True,float_buffer=True);im.colorspace_settings.name='Non-Color';im.alpha_mode='CHANNEL_PACKED';im.pixels.foreach_set(d.ravel());im.update();im.pack();return im
    iE,iT=image('lights',E),image('panes',T)
    LOOK={0:dict(mx=.045,lo=.13,hi=.93,f0=2.1,bay=1),1:dict(mx=.05,lo=.12,hi=.93,f0=1.55,bay=2),2:dict(mx=.24,lo=.2,hi=.9,f0=1.55,bay=1),3:dict(mx=.13,lo=.14,hi=.94,f0=1.8,bay=1),4:dict(mx=.05,lo=.1,hi=.95,f0=2.4,bay=1)}
    for L,k in LOOK.items():
        fs=[(f,p) for f,p in zip(faces,place) if f[8]==L]
        if not fs:continue
        m,n=material('look%d'%L);uv=n.new('UVMap',uv_map='cell').outputs[0];u,v=n.xyz(uv)[:2];cu,cv=n.m('FLOOR',u),n.m('FLOOR',v);fu,fv=n.m('FRACT',u),n.m('FRACT',v)
        A=lambda s:n.new('Attribute',attribute_name=s);org=A('org').outputs['Vector'];ax,ay=n.xyz(org)[:2];info=A('info').outputs['Vector'];tint,one=n.xyz(info)[:2]
        look=n.vec(n.m('DIVIDE',n.m('ADD',n.m('ADD',cu,ax),.5),W),n.m('DIVIDE',n.m('ADD',n.m('ADD',cv,ay),.5),H),0)
        tex=lambda im:(lambda t:(n.link(look,t.inputs[0]),t)[1])(n.new('TexImage',image=im,interpolation='Closest'))
        e,t=tex(iE),tex(iT);tx,ty,tr=n.xyz(t.outputs[0])[:3]
        bay=k['bay'];fb=n.m('FRACT',n.m('MULTIPLY',u,bay*1.)) if bay>1 else fu
        band=lambda f,a,b:n.m('MULTIPLY',n.m('GREATER_THAN',f,a),n.m('LESS_THAN',f,b))
        win=n.m('MULTIPLY',n.m('MULTIPLY',band(fb,k['mx'],1-k['mx']),band(fv,k['lo'],k['hi'])),t.outputs[1] if L==1 else 1.)
        N0=n.new('NewGeometry').outputs['Normal'];tan=n.v('NORMALIZE',n.v('CROSS_PRODUCT',(0,0,1),N0))
        # panes hang a little askew and bulge a little, so each mirrors its own piece of sky
        bx=n.m('MULTIPLY',n.m('SUBTRACT',fu,.5),n.m('MULTIPLY',n.m('SUBTRACT',tr,.5),.012));Nw=n.v('NORMALIZE',n.v('ADD',N0,n.v('ADD',n.v('SCALE',tan,n.m('ADD',tx,bx)),n.vec(0,0,ty))))
        blind=n.m('GREATER_THAN',fv,n.m('SUBTRACT',k['hi'],n.m('MULTIPLY',e.outputs[1],k['hi']-k['lo'])))
        up=n.m('ADD',.5,n.m('MULTIPLY',n.step(.35,.9,fv),1.)) if L!=1 else n.m('ADD',.75,n.m('MULTIPLY',fv,.45))
        power=n.m('MULTIPLY',up,n.m('SUBTRACT',1,n.m('MULTIPLY',blind,.62)))
        g={0:n.mix(tint,(.012,.022,.036,1),(.02,.032,.045,1)),1:(.014,.02,.03),2:(.012,.016,.022),3:(.006,.007,.01),4:(.09,.05,.012)}[L]
        gl=n.new('BsdfPrincipled');n.put(gl.inputs['Base Color'],g if hasattr(g,'node') else (*g,1));gl.inputs['Roughness'].default_value=.05;gl.inputs['IOR'].default_value=k['f0'];n.link(Nw,gl.inputs['Normal'])
        if L==4:gl.inputs['Specular Tint'].default_value=(1,.72,.32,1)
        n.link(e.outputs[0],gl.inputs['Emission Color']);n.link(n.m('MULTIPLY',power,glow),gl.inputs['Emission Strength'])
        wall={0:n.mix(tint,(.05,.07,.1,1),(.16,.19,.24,1)),1:n.mix(tint,(.42,.43,.45,1),(.17,.18,.21,1)),2:n.mix(tint,(.2,.13,.105,1),(.5,.49,.5,1)),3:(.012,.013,.017),4:(.16,.1,.035)}[L]
        wl=pbr(n,wall,.55 if L!=3 else .4,0 if L!=0 else .6)
        mx=n.new('MixShader');n.put(mx.inputs[0],win);n.link(wl,mx.inputs[1]);n.link(gl.outputs[0],mx.inputs[2]);n.link(mx.outputs[0],n.out.inputs[0])
        v=[];uvs=[];org=[];info=[]
        for (f,p) in fs:
            (ax0,az0),(bx0,bz0),y0,y1,u0,u1=f[0],f[1],f[2],f[3],f[4],f[5];v+=[[ax0*S,-az0*S,y0*S],[bx0*S,-bz0*S,y0*S],[bx0*S,-bz0*S,y1*S],[ax0*S,-az0*S,y1*S]];uvs+=[[u0,0],[u1-1e-4,0],[u1-1e-4,f[7]-1e-4],[u0,f[7]-1e-4]];org.append([p[0],p[1],0]);info.append([f[11],0,0])
        mesh('look%d'%L,v,np.arange(len(v)).reshape(-1,4),m,uvs,dict(org=org,info=info))
    roofm=plain('roof',(.05,.055,.065),.8);metal=plain('plant',(.12,.13,.15),.5,.3);v=[];f=[]
    for q in roofs:
        if len(q)==4:f.append([len(v)+k for k in range(4)])
        else:f+=[[len(v),len(v)+k,len(v)+k+1,len(v)+k+2] for k in range(1,len(q)-2,2)]
        v+=[[x*S,-z*S,y*S] for x,z,y in q]
    mesh('roofs',v,f,roofm)
    pl=np.array(plants+units);vv,ff=boxes(np.stack([pl[:,0]*S,-pl[:,1]*S,(pl[:,4]+pl[:,5])/2*S],1),np.stack([pl[:,2],pl[:,3],(pl[:,5]-pl[:,4])/2],1)*S,pl[:,6]);mesh('plant',vv,ff,metal)
    sl=np.array(slabs);print('balconies',len(sl));vv,ff=boxes(np.stack([sl[:,0]*S,-sl[:,1]*S,sl[:,4]*S],1),np.stack([sl[:,2],sl[:,3],np.full(len(sl),.0011)],1)*S,sl[:,5]);mesh('balconies',vv,ff,plain('slab',(.5,.51,.54),.6))
    for k,(c,s) in enumerate([((.45,.62,1.),1.6),((1.,.86,.66),1.3),((.55,.5,1.),1.5)]):
        cr=np.array([c0 for c0 in crowns if c0[6]==k])
        if len(cr):vv,ff=boxes(np.stack([cr[:,0]*S,-cr[:,1]*S,cr[:,4]*S],1),np.stack([cr[:,2],cr[:,3],np.full(len(cr),.004)],1)*S,cr[:,5]);mesh('crown%d'%k,vv,ff,plain('crown%d'%k,(0,0,0),emit=c,strength=s*glow*1.6))
    return r
def lathe(cx,cz,prof,seg,mat,name,smooth=True,uvs=False):
    pr=np.array(prof,float);an=np.linspace(0,2*np.pi,seg,endpoint=False);v=np.stack([cx+pr[:,1][:,None]*np.sin(an),np.broadcast_to(pr[:,0][:,None],(len(pr),seg)),cz+pr[:,1][:,None]*np.cos(an)],-1).reshape(-1,3)
    i,j=np.meshgrid(np.arange(len(pr)-1),np.arange(seg),indexing='ij');a=i*seg+j;b=i*seg+(j+1)%seg;f=np.stack([a,b,b+seg,a+seg],-1).reshape(-1,4)
    uv=np.stack([np.stack([j,pr[i,0]],-1),np.stack([j+1,pr[i,0]],-1),np.stack([j+1,pr[i+1,0]],-1),np.stack([j,pr[i+1,0]],-1)],2).reshape(-1,2)
    return mesh(name,P(v[:,0],v[:,1],v[:,2]),f,mat,uv,smooth=smooth)
def cntower(glow=1.,led=1.):
    conc=plain('concrete',(.52,.53,.55),.75);ys=np.concatenate([np.linspace(0,.6,18),np.linspace(.66,3.36,46)]);X=0;Z=-3;rows=[];strips=[]
    for y in ys:
        t=y/3.36;out=.31+(.076-.31)*t**.52;core=.086+(.056-.086)*t;half=.04+(.024-.04)*t;ring=[]
        for k in range(3):
            th=2*np.pi*k/3-.35;d=np.array([np.cos(th),np.sin(th)]);s=np.array([-d[1],d[0]]);j=math.sqrt(max(core**2-half**2,1e-6))
            ring+=[d*j-s*half,d*(out-.01)-s*half,d*out-s*half*.6,d*out+s*half*.6,d*(out-.01)+s*half,d*j+s*half]
            m=d*0;th2=th+np.pi/3;d2=np.array([np.cos(th2),np.sin(th2)]);ring+=[d2*core*.98]
        rows.append([[X+q[0],y,Z+q[1]] for q in ring])
    v=np.array(rows);n=v.shape[1];i,j=np.meshgrid(np.arange(len(ys)-1),np.arange(n),indexing='ij');a=i*n+j;b=i*n+(j+1)%n;q=v.reshape(-1,3);mesh('shaft',P(q[:,0],q[:,1],q[:,2]),np.stack([a,b,b+n,a+n],-1).reshape(-1,4),conc)
    # lines of light in the three recesses, blue below and violet above, that wash the concrete
    m,nn=material('led');z=nn.xyz(nn.new('NewGeometry').outputs['Position'])[2];c=nn.ramp(nn.m('DIVIDE',z,33.6),[(0,(.03,.2,1.)),(.45,(.1,.2,1.)),(1,(.55,.16,1.))]);em=nn.new('Emission');nn.link(c,em.inputs[0]);em.inputs[1].default_value=190*glow*led;nn.link(em.outputs[0],nn.out.inputs[0])
    vs=[];fs=[]
    for k in range(3):
        th=2*np.pi*k/3-.35+np.pi/3;d=np.array([np.cos(th),np.sin(th)]);s=np.array([-d[1],d[0]]);b=len(vs)
        for y in ys:
            core=.086+(.056-.086)*y/3.36+.0025
            for g in(-1,1):p=d*core+s*g*.0045;vs.append([X+p[0],y,Z+p[1]])
        fs+=[[b+2*i,b+2*i+1,b+2*i+3,b+2*i+2] for i in range(len(ys)-1)]
    vs=np.array(vs);o=mesh('leds',P(vs[:,0],vs[:,1],vs[:,2]),fs,m);o.visible_camera=False;o.visible_glossy=False
    white=plain('radome',(.72,.73,.76),.35);dark=plain('podroof',(.2,.21,.24),.5)
    m,nn=material('podglass');u,v2=nn.xyz(nn.new('UVMap',uv_map='cell').outputs[0])[:2];mull=nn.m('GREATER_THAN',nn.m('FRACT',nn.m('MULTIPLY',u,.5)),.14);fl=nn.m('GREATER_THAN',nn.m('FRACT',nn.m('DIVIDE',nn.m('SUBTRACT',v2,3.484),.027)),.24);k=nn.m('MULTIPLY',mull,fl)
    nn.link(pbr(nn,(.02,.03,.04),.06,ior=1.8,emit=(1.,.74,.44),strength=nn.m('MULTIPLY',k,3.2*glow)),nn.out.inputs[0])
    lathe(X,Z,[(3.3,.055),(3.335,.1),(3.36,.15),(3.385,.18),(3.415,.196),(3.445,.197),(3.47,.186),(3.482,.17)],96,white,'radome');lathe(X,Z,[(3.482,.17),(3.4825,.214),(3.488,.216)],96,dark,'deck');lathe(X,Z,[(3.488,.212),(3.536,.222),(3.59,.206)],96,m,'podglass',False)
    lathe(X,Z,[(3.59,.21),(3.597,.21),(3.602,.17),(3.66,.158),(3.672,.13),(3.7,.07),(3.7,.02)],96,white,'podtop');lathe(X,Z,[(3.7,.058),(4.42,.04)],6,conc,'upper',False)
    lathe(X,Z,[(4.41,.04),(4.432,.07),(4.45,.082)],48,white,'sky1');m2,n3=material('skyglass');n3.link(pbr(n3,(.02,.03,.04),.06,emit=(1.,.74,.44),strength=2.4*glow),n3.out.inputs[0]);lathe(X,Z,[(4.45,.084),(4.485,.084)],48,m2,'sky2',False);lathe(X,Z,[(4.485,.086),(4.5,.08),(4.52,.05),(4.53,.03)],48,white,'sky3')
    lathe(X,Z,[(4.52,.028),(4.72,.024),(4.721,.019),(4.96,.016),(4.961,.012),(5.2,.009),(5.201,.006),(5.533,.003)],10,white,'mast')
    m3,n4=material('mastlight');e=n4.new('Emission');e.inputs[0].default_value=(.6,.25,1,1);e.inputs[1].default_value=1.2*glow;n4.link(e.outputs[0],n4.out.inputs[0]);lathe(X,Z,[(3.703,.075),(3.709,.075)],48,m3,'halo',False);lathe(X,Z,[(4.405,.05),(4.41,.05)],32,m3,'halo2',False)
def dome(glow=1.):
    m,n=material('dome');p=n.new('NewGeometry').outputs['Position'];x,y,z=n.xyz(p)[:3];lx=n.m('DIVIDE',n.m('ADD',x,17.5),9.2);h=n.m('CLAMP' if False else 'DIVIDE',n.m('SUBTRACT',z,3.),5.)
    b=n.m('DIVIDE',lx,n.m('MAXIMUM',n.m('SQRT',n.m('MAXIMUM',n.m('SUBTRACT',1,n.m('MULTIPLY',h,h)),.01)),.1));seam=n.m('LESS_THAN',n.m('ABSOLUTE',n.m('SUBTRACT',n.m('FRACT',n.m('MULTIPLY',b,11)),.5)),.045)
    big=n.m('MINIMUM',n.m('MINIMUM',n.m('ABSOLUTE',n.m('ADD',b,.36)),n.m('ABSOLUTE',n.m('SUBTRACT',b,.3))),n.m('ABSOLUTE',n.m('SUBTRACT',b,.72)));rib=n.m('LESS_THAN',big,.012);k=n.m('SUBTRACT',1,n.m('MAXIMUM',n.m('MULTIPLY',seam,.25),n.m('MULTIPLY',rib,.65)))
    col=n.mix(k,(.12,.13,.15,1),(.72,.74,.78,1));n.link(pbr(n,col,.38),n.out.inputs[0])
    prof=[(.3+.5*math.sin(i/24*math.pi/2),.92*math.cos(i/24*math.pi/2)+.0005) for i in range(25)];lathe(-1.75,-2,prof,128,m,'dome')
    conc=plain('ring',(.34,.35,.38),.7);lathe(-1.75,-2,[(.255,.93),(.262,.965),(.298,.965),(.3,.92)],128,conc,'eave',False)
    m,n=material('domewall');u,v=n.xyz(n.new('UVMap',uv_map='cell').outputs[0])[:2];r=n.m('FRACT',n.m('MULTIPLY',n.m('SINE',n.m('ADD',n.m('MULTIPLY',n.m('FLOOR',u),12.9898),n.m('MULTIPLY',n.m('FLOOR',n.m('DIVIDE',v,.05)),78.233))),43758.5));w=n.m('MULTIPLY',n.m('GREATER_THAN',n.m('FRACT',u),.16),n.m('MULTIPLY',n.m('GREATER_THAN',n.m('FRACT',n.m('DIVIDE',v,.05)),.3),n.m('GREATER_THAN',v,.03)))
    n.link(pbr(n,(.2,.2,.22),.5,emit=(1,.7,.38),strength=n.m('MULTIPLY',w,n.m('MULTIPLY',n.m('ADD',.12,n.m('MULTIPLY',r,r)),1.7*glow))),n.out.inputs[0]);lathe(-1.75,-2,[(0,.93),(.05,.93),(.1,.93),(.15,.93),(.2,.93),(.256,.93)],150,m,'domewall',False)
    e,n=material('eavelight');q=n.new('Emission');q.inputs[0].default_value=(.35,.5,1,1);q.inputs[1].default_value=2.6*glow;n.link(q.outputs[0],n.out.inputs[0]);lathe(-1.75,-2,[(.3,.945),(.305,.945)],128,e,'eavelight',False)
def lamps(glow=1.,seed=3):
    r=np.random.default_rng(seed);L=np.array(G['lamps']).reshape(-1,8);s=bpy.context.scene
    ico=lambda n,rad:(bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=n,radius=rad),bpy.context.object)[1]
    def dots(name,pos,rad,col,power):
        c=np.asarray(pos)*[S,-S,S];c=np.stack([np.asarray(pos)[:,0]*S,-np.asarray(pos)[:,2]*S,np.asarray(pos)[:,1]*S],1);q=np.array([[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]])*rad*S;f=np.array([[0,2,4],[2,1,4],[1,3,4],[3,0,4],[2,0,5],[1,2,5],[3,1,5],[0,3,5]])
        m,n=material(name);e=n.new('Emission');e.inputs[0].default_value=(*col,1);e.inputs[1].default_value=power*glow;n.link(e.outputs[0],n.out.inputs[0]);mesh(name,(q[None]+c[:,None]).reshape(-1,3),(f[None]+np.arange(len(c))[:,None,None]*6).reshape(-1,3),m)
    sh=L[(L[:,7]==0)];k=np.argmax(sh[:,4:7],1);dots('shorewarm',sh[k==0][:,:3],.0065,(1,.5,.18),26);dots('shorecool',sh[k==2][:,:3],.0065,(.5,.7,1.),20)
    # street lamps between the buildings: seldom seen themselves, they warm the lower floors
    x=r.uniform(-17,10,2600);z=-.5-14*r.random(2600)**1.3;z=np.where(r.random(2600)<.6,np.round(z/.55)*.55+.27,z);dots('streets',np.stack([x,np.full_like(x,.085),z],1),.0075,(1,.52,.2),16)
    red=np.array(G['tops']);dots('beacons',red+[0,.012,0],.006,(1,.05,.02),20)
    # trees along the water
    q=[];t=plain('leaves',(.018,.03,.016),.9)
    n=1500;x=r.uniform(-17,9,n);z=-.1-.32*r.random(n);bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=1);o=bpy.context.object;b=np.array([v.co for v in o.data.vertices]);fa=np.array([p.vertices for p in o.data.polygons]);bpy.data.objects.remove(o)
    h=r.uniform(.035,.085,n);V=(b[None]*(1+.32*r.normal(size=(n,len(b),1))))*np.stack([h*.55,h*.55,h*.62],1)[:,None]*S+np.stack([x*S,-z*S,h*.75*S],1)[:,None];mesh('trees',V.reshape(-1,3),(fa[None]+np.arange(n)[:,None,None]*len(b)).reshape(-1,3),t)
    v,f=boxes([[0,2005,-.4]],[[4000,2000,.6]]);mesh('land',v,f,plain('land',(.03,.032,.038),.8))
def number(glow=1.,show=0):
    'the tower with the number, seen from afar'
    q=G['NUM'];x,z,w,h=q['x'],q['z'],q['w'],q['h'];m,n=material('num');uv=n.new('UVMap',uv_map='cell').outputs[0];u,v=n.xyz(uv)[:2];fu,fv=n.m('FRACT',u),n.m('FRACT',v)
    win=n.m('MULTIPLY',n.m('MULTIPLY',n.m('GREATER_THAN',fu,.07),n.m('LESS_THAN',fu,.93)),n.m('MULTIPLY',n.m('GREATER_THAN',fv,.13),n.m('LESS_THAN',fv,.9)))
    r=lambda a:n.m('FRACT',n.m('MULTIPLY',n.m('SINE',n.m('ADD',n.m('MULTIPLY',n.m('FLOOR',u),12.9898+a),n.m('MULTIPLY',n.m('FLOOR',v),78.233))),43758.5));N0=n.new('NewGeometry').outputs['Normal']
    Nw=n.v('NORMALIZE',n.v('ADD',N0,n.vec(n.m('MULTIPLY',n.m('SUBTRACT',r(3.),.5),.016),0,n.m('MULTIPLY',n.m('SUBTRACT',r(7.),.5),.016))));lit=n.m('LESS_THAN',r(1.),.09)
    a=pbr(n,(.012,.02,.034),.04,ior=2.2,normal=Nw,emit=(1,.72,.42),strength=n.m('MULTIPLY',lit,.7*glow));b=pbr(n,(.05,.065,.09),.4,.7);s=n.new('MixShader');n.link(win,s.inputs[0]);n.link(b,s.inputs[1]);n.link(a,s.inputs[2]);n.link(s.outputs[0],n.out.inputs[0])
    W=w/2+.02;d=.52;k=[(-W,0),(W,0),(W,-d),(-W,-d)];v=[];uv=[]
    for i in range(4):
        p,q2=k[i],k[(i+1)%4];nn=(33+1.2) if i%2==0 else 16
        v+=[[(x+p[0])*S,-(z+p[1])*S,0],[(x+q2[0])*S,-(z+q2[1])*S,0],[(x+q2[0])*S,-(z+q2[1])*S,h*S],[(x+p[0])*S,-(z+p[1])*S,h*S]];uv+=[[0,0],[nn,0],[nn,45],[0,45]]
    mesh('number',v,np.arange(16).reshape(-1,4),m,uv);vv,ff=boxes([[x*S,-(z-.26)*S,(h+.015)*S],[x*S,-(z-.26)*S,(h+.075)*S]],[[(W+.002)*S,.262*S,.015*S],[w*.3*S,.14*S,.045*S]]);mesh('numcap',vv,ff,plain('cap',(.05,.055,.07),.5,.5))
    e=plain('capline',(0,0,0),emit=(.5,.68,1),strength=2.4*glow);vv,ff=boxes([[x*S,-(z+.0015)*S,(h+.027)*S]],[[(W+.003)*S,.0015*S,.0016*S]]);mesh('capline',vv,ff,e)
def water(rough=.035,k=1.):
    m,n=material('lake');p=n.new('NewGeometry').outputs['Position'];x,y,z=n.xyz(p)[:3];q=n.vec(n.m('MULTIPLY',x,.55),y,0);h=n.m('ADD',n.m('MULTIPLY',n.noise(q,.16,3,.55),1.1),n.m('ADD',n.m('MULTIPLY',n.noise(q,.9,4,.6),.26),n.m('MULTIPLY',n.noise(q,5.,3,.6),.05)))
    b=n.new('Bump');b.inputs['Strength'].default_value=1;b.inputs['Distance'].default_value=.42*k;n.link(h,b.inputs['Height']);n.link(pbr(n,(.002,.008,.022),rough,ior=1.333,normal=b.outputs[0]),n.out.inputs[0])
    v=[[-4000,.6,0],[-4000,-900,0],[4000,-900,0],[4000,.6,0]];mesh('lake',v,[[0,1,2,3]],m)
def haze(d=.0009,h=14):
    m,n=material('haze');z=n.xyz(n.new('NewGeometry').outputs['Position'])[2];q=n.new('VolumePrincipled');q.inputs['Color'].default_value=(.9,.93,1,1);q.inputs['Anisotropy'].default_value=.45;n.link(n.m('MULTIPLY',n.m('EXPONENT',n.m('DIVIDE',z,-h)),d),q.inputs['Density']);n.link(q.outputs[0],n.out.inputs['Volume']);v,f=boxes([[0,190,35]],[[420,195,35.2]]);mesh('haze',v,f,m)
def camera(c,A,wide=None):
    'the page keeps uprights upright by shifting the lens; so does this camera'
    d=bpy.data.cameras.new('c');o=bpy.data.objects.new('c',d);s=bpy.context.scene;s.collection.objects.link(o);s.camera=o;p=c['p'];o.location=(p[0]*S,-p[2]*S,p[1]*S);o.rotation_euler=(math.pi/2+c['pitch'],0,-c['yaw'])
    d.sensor_fit='HORIZONTAL';d.sensor_width=36;d.lens=36/(2*c['t']*A);d.shift_x=-c['sx']/2;d.shift_y=-c['sy']/(2*A);d.clip_start=.05;d.clip_end=1e5;return o
def world(path,k=1.,plate=None):
    s=bpy.context.scene;W=bpy.data.worlds.new('w');s.world=W;W.use_nodes=True;n=N(W.node_tree);bg=[x for x in W.node_tree.nodes if x.type=='BACKGROUND'][0];t=n.new('TexEnvironment',image=bpy.data.images.load(path));g=n.new('TexCoord');mp=n.new('Mapping');mp.inputs['Rotation'].default_value=(0,0,-math.pi/2);n.link(g.outputs['Generated'],mp.inputs[0]);n.link(mp.outputs[0],t.inputs[0]);n.link(t.outputs[0],bg.inputs[0]);bg.inputs[1].default_value=k
    if plate:
        im=n.new('TexImage',image=bpy.data.images.load(plate),interpolation='Cubic');tc=n.new('TexCoord');n.link(tc.outputs['Window'],im.inputs[0]);b2=n.new('Background');n.link(im.outputs[0],b2.inputs[0]);b2.inputs[1].default_value=k;mx=n.new('MixShader');lp=n.new('LightPath');n.link(lp.outputs['Is Camera Ray'],mx.inputs[0]);n.link(bg.outputs[0],mx.inputs[1]);n.link(b2.outputs[0],mx.inputs[2]);o=[x for x in W.node_tree.nodes if x.type=='OUTPUT_WORLD'][0];n.link(mx.outputs[0],o.inputs[0])
    return bg
