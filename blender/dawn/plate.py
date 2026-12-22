'the city as the page projects it onto its own buildings: once lit by the sky alone, once by its lamps alone'
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from common import *;a=args();X0,X1,Y0,Y1=-.56,.42,-.022,.194;E=(-1.6,.42,24.6);w=int(a.get('w',4096));h=round(w*(Y1-Y0)/(X1-X0))
s=start(w,h,int(a.get('spp',96)),6,2);from city import *
night=a['mode']=='lights';g=1. if night else 0.
build(lit=float(a.get('lit',1.15)),glow=g);cntower(g,float(a.get('led',.5)));dome(g);lamps(g);number(g)
if float(a.get('haze',.0009))>0:haze(float(a.get('haze',.0009)))
world(B+'out/'+a.get('sky','w2')+'.exr',0. if night else 1.)
if 'sun' in a: # the sun itself, once it is up
    import mathutils;L=bpy.data.lights.new('sun','SUN');L.energy=float(a['sun']);L.color=tuple(map(float,a.get('col','1,.55,.28').split(',')));L.angle=math.radians(.6);o=bpy.data.objects.new('sun',L);s.collection.objects.link(o);el=math.radians(float(a.get('sel',3)));d=mathutils.Vector((math.sin(AZ)*math.cos(el),math.cos(AZ)*math.cos(el),math.sin(el)));o.rotation_euler=d.to_track_quat('Z','Y').to_euler()
d=bpy.data.cameras.new('c');o=bpy.data.objects.new('c',d);s.collection.objects.link(o);s.camera=o;o.location=(E[0]*S,-E[2]*S,E[1]*S);o.rotation_euler=(math.pi/2,0,0);d.sensor_fit='HORIZONTAL';d.sensor_width=36;d.lens=36/(X1-X0);d.shift_x=(X0+X1)/2/(X1-X0);d.shift_y=(Y0+Y1)/2/(X1-X0);d.clip_start=.5;d.clip_end=1e5
s.render.film_transparent=True;s.render.image_settings.color_mode='RGBA'
if 'crop' in a:x0,x1,y0,y1=map(float,a['crop'].split(','));s.render.use_border=True;s.render.use_crop_to_border=True;s.render.border_min_x,s.render.border_max_x,s.render.border_min_y,s.render.border_max_y=x0,x1,y0,y1
save(s,B+'out/'+a['o']+'.exr',True)
