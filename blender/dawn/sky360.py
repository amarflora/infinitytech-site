'a whole sky as light for the other scenes'
import re,os
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'sky.py')).read()
src=re.sub(r"\nsave\(.*","",src);src=src.replace("if a.get('pano','0')=='1':","if False:")
exec(src)
cd.shift_x=cd.shift_y=0;cd.type='PANO';cd.panorama_type='EQUIRECTANGULAR';co.rotation_euler=(math.pi/2,0,0);s.render.resolution_x=int(a.get('W',2048));s.render.resolution_y=int(a.get('W',2048))//2
s.view_settings.view_transform='Raw' if False else 'Standard';save(s,B+'out/'+a['o']+'.exr',True)
