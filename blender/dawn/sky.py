import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *
a=args();w=int(a.get('w',1024));h=int(a.get('h',384));s=start(w,h,int(a.get('spp',48)),vol=int(a.get('vb',6)),exposure=float(a.get('ex',0)))
el=math.radians(float(a.get('el',-1)));lel=math.radians(float(a.get('lel',1)))
W=bpy.data.worlds.new('sky');s.world=W;W.use_nodes=True;n=N(W.node_tree);bg=[x for x in W.node_tree.nodes if x.type=='BACKGROUND'][0]
t=n.new('TexSky',sky_type='MULTIPLE_SCATTERING');t.sun_elevation=el;t.sun_rotation=AZ;t.sun_disc=False
t.altitude=float(a.get('alt',50));t.air_density=float(a.get('air',1));t.aerosol_density=float(a.get('dust',1));t.ozone_density=float(a.get('oz',1.6))
n.link(t.outputs[0],bg.inputs[0]);bg.inputs[1].default_value=float(a.get('sky',1))
if float(a.get('cloud',1))>0:
    L=bpy.data.lights.new('sun','SUN');L.energy=float(a.get('sun',3));L.color=tuple(map(float,a.get('col','1,.42,.2').split(',')));L.angle=math.radians(1)
    o=bpy.data.objects.new('sun',L);s.collection.objects.link(o);import mathutils
    d=mathutils.Vector((math.sin(AZ)*math.cos(lel),math.cos(AZ)*math.cos(lel),math.sin(lel)));o.rotation_euler=d.to_track_quat('Z','Y').to_euler()
    z0,z1=float(a.get('z0',150)),float(a.get('z1',185))
    bpy.ops.mesh.primitive_cube_add(size=1,location=(0,3000,(z0+z1)/2));c=bpy.context.object;c.scale=(14000,14000,z1-z0)
    m=bpy.data.materials.new('cloud');m.use_nodes=True;m.node_tree.nodes.clear();n=N(m.node_tree);out=n.new('OutputMaterial')
    P=n.new('NewGeometry').outputs['Position'];x,y,z=n.xyz(P)[:3]
    k=n.m('DIVIDE',n.m('SUBTRACT',z,z0),z1-z0)
    q=n.vec(n.m('ADD',n.m('MULTIPLY',x,.8),n.m('MULTIPLY',y,.25)),n.m('MULTIPLY',y,.62),n.m('MULTIPLY',z,1.35));q=n.v('ADD',q,(float(a.get('sx',0)),float(a.get('sy',0)),0))
    big=n.noise(q,1/float(a.get('bigs',900)),2,.5);mid=n.noise(q,1/float(a.get('mids',150)),9,float(a.get('ro',.58)),2.1,.25)
    shape=n.m('SUBTRACT',1,n.m('ADD',n.m('MULTIPLY',n.m('POWER',k,2.),.75),n.m('MULTIPLY',n.m('SUBTRACT',1,n.step(0,.18,k)),.9)))
    f=n.m('ADD',n.m('ADD',n.m('MULTIPLY',big,1.05),n.m('MULTIPLY',mid,.95)),n.m('MULTIPLY',shape,.32))
    th=float(a.get('th',1.32));den=n.m('MULTIPLY',n.step(th,th+float(a.get('soft',.16)),f),float(a.get('den',.12)))
    pv=n.new('VolumePrincipled');pv.inputs['Color'].default_value=(.97,.97,.98,1);pv.inputs['Anisotropy'].default_value=float(a.get('an',.55));n.link(den,pv.inputs['Density']);n.link(pv.outputs[0],out.inputs['Volume']);c.data.materials.append(m)
cd=bpy.data.cameras.new('c');co=bpy.data.objects.new('c',cd);s.collection.objects.link(co);s.camera=co;co.location=(0,-240,4.2)
if a.get('pano','0')=='1':
    cd.type='PANO'
    try:cd.panorama_type='EQUIRECTANGULAR';q=cd
    except Exception:q=cd.cycles;q.panorama_type='EQUIRECTANGULAR'
    q.longitude_min=math.radians(-90);q.longitude_max=math.radians(90);q.latitude_min=math.radians(-2);q.latitude_max=math.radians(64);co.rotation_euler=(math.pi/2,0,0)
else:
    co.rotation_euler=(math.pi/2,0,0);cd.sensor_fit='HORIZONTAL';cd.sensor_width=36;tA=float(a.get('tA',.45));cd.lens=36/(2*tA);cd.shift_y=float(a.get('shy',.17));cd.clip_end=1e6;cd.clip_start=.1
    if 'A' in a:A=float(a['A']);t_=float(a.get('t','.163'));cd.lens=36/(2*t_*A);cd.shift_x=-float(a.get('cx','.36'))/2;cd.shift_y=-float(a.get('cy','-.5'))/(2*A);co.location=(-16,-243,4.2)
save(s,B+'out/'+a['o']+('.exr' if 'exr' in a else '.png'),'exr' in a)
