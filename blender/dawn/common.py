import bpy,sys,math,time,json,os
B=os.path.dirname(os.path.abspath(__file__))+'/'
AZ=.09 # where the sun is, as in home/world.js
os.makedirs(B+'out',exist_ok=True)
def args():
    a=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
    return dict(x.split('=',1) for x in a)
def start(w,h,spp,bounces=6,vol=6,view='AgX',look='AgX - Medium High Contrast',exposure=0):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene;p=bpy.context.preferences.addons['cycles'].preferences
    p.compute_device_type='METAL';p.get_devices()
    for d in p.devices:d.use=d.type=='METAL'
    s.render.engine='CYCLES';c=s.cycles;c.device='GPU';c.samples=spp;c.use_adaptive_sampling=True;c.adaptive_threshold=.01
    c.use_denoising=True;c.denoiser='OPENIMAGEDENOISE'
    for k,v in dict(denoising_use_gpu=True,denoising_prefilter='ACCURATE',denoising_input_passes='RGB_ALBEDO_NORMAL').items():
        try:setattr(c,k,v)
        except Exception as e:print('no',k,e)
    c.max_bounces=max(bounces,vol);c.diffuse_bounces=min(4,bounces);c.glossy_bounces=bounces;c.transmission_bounces=bounces;c.volume_bounces=vol;c.transparent_max_bounces=16
    c.sample_clamp_indirect=8;c.use_light_tree=True;c.caustics_reflective=False;c.caustics_refractive=False
    s.render.resolution_x=w;s.render.resolution_y=h;s.render.resolution_percentage=100;s.render.film_transparent=False
    s.view_settings.view_transform=view
    try:s.view_settings.look=look
    except Exception as e:print('look',e)
    s.view_settings.exposure=exposure
    s.render.use_persistent_data=True
    return s
class N:
    'a small helper to write shader nodes as formulas'
    def __init__(self,tree):self.t=tree
    def new(self,kind,**k):
        n=self.t.nodes.new('ShaderNode'+kind)
        for a,v in k.items():setattr(n,a,v)
        return n
    def link(self,a,b):self.t.links.new(a,b)
    def put(self,sock,v):
        if hasattr(v,'node'):self.link(v,sock)
        elif v is not None:sock.default_value=v
    def m(self,op,*v,clamp=False):
        n=self.new('Math',operation=op,use_clamp=clamp)
        for i,x in enumerate(v):self.put(n.inputs[i],x)
        return n.outputs[0]
    def v(self,op,*v):
        n=self.new('VectorMath',operation=op)
        for i,x in enumerate(v):
            if op=='SCALE' and i==1:self.put(n.inputs['Scale'],x)
            else:self.put(n.inputs[i],x)
        return n.outputs['Value' if op in('DOT_PRODUCT','LENGTH','DISTANCE') else 'Vector']
    def xyz(self,v):n=self.new('SeparateXYZ');self.put(n.inputs[0],v);return n.outputs
    def vec(self,x=0,y=0,z=0):
        n=self.new('CombineXYZ')
        for i,q in enumerate((x,y,z)):self.put(n.inputs[i],q)
        return n.outputs[0]
    def step(self,a,b,x):
        n=self.new('MapRange',interpolation_type='SMOOTHSTEP')
        self.put(n.inputs['Value'],x);self.put(n.inputs['From Min'],a);self.put(n.inputs['From Max'],b);return n.outputs[0]
    def noise(self,v,scale,detail=4,rough=.55,lac=2.,dist=0.):
        n=self.new('TexNoise',noise_dimensions='3D');self.put(n.inputs['Vector'],v)
        for k,x in dict(Scale=scale,Detail=detail,Roughness=rough,Lacunarity=lac,Distortion=dist).items():self.put(n.inputs[k],x)
        return n.outputs[0]
    def mix(self,f,a,b):
        n=self.new('Mix',data_type='RGBA');self.put(n.inputs[0],f);self.put(n.inputs[6],a);self.put(n.inputs[7],b);return n.outputs[2]
    def ramp(self,f,stops,mode='EASE'):
        n=self.new('ValToRGB');self.put(n.inputs[0],f);r=n.color_ramp;r.interpolation=mode
        while len(r.elements)<len(stops):r.elements.new(.5)
        for e,(p,c) in zip(r.elements,stops):e.position=p;e.color=(*c,1)
        return n.outputs[0]
def save(s,path,exr=False):
    s.render.filepath=path;i=s.render.image_settings
    if exr:
        i.file_format='OPEN_EXR';i.color_depth='16';i.exr_codec='DWAA' if hasattr(i,'exr_codec') else None
    else:i.file_format='PNG'
    t=time.time();bpy.ops.render.render(write_still=True);print('RENDERED',os.path.basename(path),round(time.time()-t,1),'s')
