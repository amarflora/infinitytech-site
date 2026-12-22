'a whole sky as light for the other scenes'
import re,os
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'sky.py')).read()
src=re.sub(r"\nsave\(.*","",src);src=src.replace("if a.get('pano','0')=='1':","if False:")
exec(src)
cd.shift_x=cd.shift_y=0;cd.type='PANO';cd.panorama_type='EQUIRECTANGULAR';co.location=(-16,-243,4.2);co.rotation_euler=(math.pi/2,0,0);cd.longitude_min=math.radians(-50);cd.longitude_max=math.radians(50);cd.latitude_min=math.radians(-1);cd.latitude_max=math.radians(35);w=int(a.get('W',3072));s.render.resolution_x=w;s.render.resolution_y=round(w*.36);save(s,B+'out/'+a['o']+'.exr',True)
