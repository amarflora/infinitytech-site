"""Infinity Tech — the sapphire-glass sculpture as a Blender scene (hero picture and loop for infinitytech.ca).

Builds everything from nothing: the sculpture (the same band as the website's own sculpture, from the same control
points), its glass, the studio lights, the camera and a short seamless animation. Then renders a still, the frames of
the loop, or just saves the scene.

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P infinity_hero.py -- --still out/hero.png
    ... -- --save out/infinity-hero.blend                      (the scene, to open and adjust by hand)
    ... -- --frames out/frames/ --n 192                        (the loop as numbered PNG frames; encode_loop.py turns them into video)

Options (all after the lone --): --w --h size, --samples, --az --el --dist --lens --roll --tx --tz --sx --sy (the camera, see CAMERA
below), --fstop, --mat a|b|c (the glass, see "the glass" below; a is the one the site uses), --exposure (stops; 0.3 is the
site's), --bgfoot --bgtop (the backdrop's brightness at the foot and the top of the picture), --amb (the room as the glass
sees it), --back (soft sheets behind the sculpture, for the clear glass of b and c), --core (strength of the light inside
the glass), --frame F (which frame of the loop a still shows), --n frames in the loop, --from --to a range of frames to render.

The site's look: --mat a with the defaults. The first hero was darker: --exposure 0 --bgfoot 1 --bgtop 1 --amb 1.

Made with Blender 5.3; the few calls that differ between versions are tried both ways.
"""
import bpy, bmesh, sys, math, os
from mathutils import Vector

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def opt(name, default=None, cast=float):
    if '--' + name in argv:
        i = argv.index('--' + name)
        if cast is bool: return True
        return cast(argv[i + 1])
    return default

def rgb(name, default): return tuple(float(v) for v in opt(name, default, str).split(',')) + (1.0,)
W, HPX, SAMPLES = opt('w', 2400, int), opt('h', 1500, int), opt('samples', 256, int)
N, FRAME = opt('n', 192, int), opt('frame', 1, int)

# ---------------------------------------------------------------- the shape (the same numbers as sculpture.js)
CP0 = [[0.45, 0.04, 0.5], [0.0, -0.02, 1], [-0.47, -0.11, 0.5], [-0.79, -0.17, 0], [-0.99, -0.11, 0], [-1.06, 0.09, 0], [-1.01, 0.35, 0], [-0.83, 0.59, 0],
       [-0.51, 0.71, 0], [-0.21, 0.7, 0], [-0.03, 0.57, 0], [0.03, 0.35, -0.5], [0.0, 0.0, -1], [-0.04, -0.3, -0.5], [-0.07, -0.59, 0], [0.01, -0.83, 0],
       [0.21, -0.96, 0], [0.49, -0.91, 0], [0.77, -0.67, 0], [0.94, -0.37, 0], [0.97, -0.16, 0], [0.79, -0.02, 0]]
CP = [(c[0] * s, c[1] * s, c[2]) for c, s in ((c, 1.07 if 2 <= i <= 11 else (0.94 if (i >= 13 or i == 0) else 1.0)) for i, c in enumerate(CP0))]
NC, RT, WIDE, THIN, SQ, BANK = len(CP), 0.105, 1.56, 0.64, 3.2, 0.74
H = RT * 1.05
CX = CY = 0.0

def at(s):
    k = math.floor(s); u = s - k; u2 = u * u; u3 = u2 * u
    b = [(1 - 3 * u + 3 * u2 - u3) / 6, (3 * u3 - 6 * u2 + 4) / 6, (-3 * u3 + 3 * u2 + 3 * u + 1) / 6, u3 / 6]
    d = [(-3 + 6 * u - 3 * u2) / 6, (9 * u2 - 12 * u) / 6, (-9 * u2 + 6 * u + 3) / 6, (3 * u2) / 6]
    p, t = Vector((0, 0, 0)), Vector((0, 0, 0))
    for j in range(4):
        c = CP[(k + j - 1) % NC]
        p += Vector((b[j] * c[0], b[j] * c[1], b[j] * c[2] * H)); t += Vector((d[j] * c[0], d[j] * c[1], d[j] * c[2] * H))
    return p - Vector((CX, CY, 0)), t.normalized()

def frame(s):
    p, T = at(s); zt = T.z
    U = Vector((-zt * T.x, -zt * T.y, 1 - zt * T.z)).normalized(); S = T.cross(U)
    sn = math.sin((s - 1) / NC * math.pi * 2); b = BANK * sn / math.sqrt(0.3 + 0.7 * sn * sn); cb, sb = math.cos(b), math.sin(b)
    return p, S * cb + U * sb, -S * sb + U * cb          # point, across the band, out of its face

xs = [at(i * 0.1)[0] for i in range(NC * 10)]
CX = (min(p.x for p in xs) + max(p.x for p in xs)) / 2; CY = (min(p.y for p in xs) + max(p.y for p in xs)) / 2

def world(v): return Vector((v.x, -v.z, v.y))             # the sculpture stands up: its own y is up, its own z comes towards the front

def sgn(v): return -1.0 if v < 0 else 1.0

def band(name, SUB, NR, scale=1.0, sq=SQ):
    """The closed band as a mesh; scale < 1 gives a thinner band inside the same path (the light inside the glass)."""
    NS = NC * SUB; bm = bmesh.new(); rings = []
    for i in range(NS):
        p, Wv, Fv = frame(i / SUB); ring = []
        for j in range(NR):
            a = j / NR * math.pi * 2; ca, sa = math.cos(a), math.sin(a)
            ex = (abs(ca) ** (2 / sq)) * sgn(ca) * WIDE * RT * scale; ey = (abs(sa) ** (2 / sq)) * sgn(sa) * THIN * RT * scale
            ring.append(bm.verts.new(world(p + Wv * ex + Fv * ey)))
        rings.append(ring)
    for i in range(NS):
        r0, r1 = rings[i], rings[(i + 1) % NS]
        for j in range(NR): bm.faces.new((r0[j], r1[j], r1[(j + 1) % NR], r0[(j + 1) % NR]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for poly in me.polygons: poly.use_smooth = True
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    return ob

def setin(node, names, value):
    for n in (names if isinstance(names, (list, tuple)) else [names]):
        if n in node.inputs: node.inputs[n].default_value = value; return True
    return False

# ---------------------------------------------------------------- a clean scene
for ob in list(bpy.data.objects): bpy.data.objects.remove(ob, do_unlink=True)
scene = bpy.context.scene
scene.render.engine = 'CYCLES'
try:
    prefs = bpy.context.preferences.addons['cycles'].preferences; prefs.compute_device_type = 'METAL'; prefs.get_devices()
    for d in prefs.devices: d.use = (d.type == 'METAL')
    scene.cycles.device = 'GPU'
except Exception as e: print('GPU not set, rendering on the CPU:', e)
cy = scene.cycles
cy.samples = SAMPLES; cy.use_adaptive_sampling = opt('adaptive', 0.012) > 0; cy.adaptive_threshold = max(opt('adaptive', 0.012), 0.0001); cy.use_denoising = opt('denoise', 1, int) > 0
cy.seed = opt('seed', 0, int)
cy.max_bounces = 24; cy.transmission_bounces = 16; cy.glossy_bounces = 10; cy.diffuse_bounces = 2; cy.volume_bounces = 2
cy.caustics_reflective = True; cy.caustics_refractive = True; cy.blur_glossy = 0.6; cy.sample_clamp_indirect = 8.0
scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = W, HPX, 100
scene.render.film_transparent = False
for look in ('AgX - Medium High Contrast', 'Medium High Contrast'):
    try: scene.view_settings.view_transform = 'AgX'; scene.view_settings.look = look; break
    except Exception: pass
scene.view_settings.exposure = opt('exposure', 0.3)

# ---------------------------------------------------------------- the glass
# Three versions of the material, from one camera and one exposure (--mat a | b | c):
#   a  the site's glass (the owner's choice of the three): a strongly blue surface and light scattering inside, so the
#      whole body glows evenly and stays light
#   b  optical sapphire: clear glass whose blue comes from absorption, lit THROUGH by soft sheets behind it that the
#      camera cannot see, so thick parts go deep and thin parts stay bright, and the far wall is seen bent through the near
#      one (truer optics, but its near-black thick parts read as too dark on the page)
#   c  b with a restrained silver-blue coat for stronger, cooler highlights
MAT = opt('mat', 'a', str)
MD = dict(
    a=dict(base='0.02,0.09,0.8', rough=0.035, ior=1.52, abs='0.012,0.07,0.5', density=1.0, scatter=1.0, coat=0.5, coat_ior=1.5, coat_tint='1,1,1', back=0.0),
    b=dict(base='0.8,0.88,1.0', rough=0.015, ior=1.62, abs='0.01,0.06,0.62', density=24.0, scatter=0.10, coat=0.25, coat_ior=1.5, coat_tint='1,1,1', back=2.1),
    c=dict(base='0.8,0.88,1.0', rough=0.02, ior=1.62, abs='0.01,0.06,0.62', density=24.0, scatter=0.10, coat=1.0, coat_ior=2.3, coat_tint='0.72,0.84,1.0', back=2.1),
)[MAT]
glass = band('Infinity sculpture', opt('sub', 24, int), opt('nr', 144, int))
mat = bpy.data.materials.new('Sapphire glass'); mat.use_nodes = True; nt = mat.node_tree; nt.nodes.clear()
out = nt.nodes.new('ShaderNodeOutputMaterial'); pb = nt.nodes.new('ShaderNodeBsdfPrincipled')
setin(pb, 'Base Color', rgb('base', MD['base'])); setin(pb, 'Roughness', opt('rough', MD['rough'])); setin(pb, 'IOR', opt('ior', MD['ior']))
setin(pb, ['Transmission Weight', 'Transmission'], 1.0); setin(pb, ['Coat Weight', 'Clearcoat'], opt('coat', MD['coat'])); setin(pb, ['Coat Roughness', 'Clearcoat Roughness'], 0.02); setin(pb, 'Coat IOR', MD['coat_ior']); setin(pb, 'Coat Tint', rgb('coat_tint', MD['coat_tint']))
# Shadow rays pass through the surface (tinted), so the studio lights reach the inside of the glass and light what scatters there
lpm = nt.nodes.new('ShaderNodeLightPath'); thru = nt.nodes.new('ShaderNodeBsdfTransparent'); setin(thru, 'Color', (0.55, 0.75, 1.0, 1)); smix = nt.nodes.new('ShaderNodeMixShader')
nt.links.new(lpm.outputs['Is Shadow Ray'], smix.inputs[0]); nt.links.new(pb.outputs['BSDF'], smix.inputs[1]); nt.links.new(thru.outputs['BSDF'], smix.inputs[2]); nt.links.new(smix.outputs[0], out.inputs['Surface'])
# What is left of white light after a metre of this glass is 'abs'; 'density' scales it. Thick parts go deep, thin parts stay bright.
# (An earlier version of this line had the density swallowed by a comment, so it stayed at 1: the version 'a' look keeps that value on purpose.)
vol = nt.nodes.new('ShaderNodeVolumeAbsorption'); setin(vol, 'Color', rgb('abs', MD['abs']))
setin(vol, 'Density', opt('density', MD['density']))
# A little scattering inside: the body of the glass picks up light and glows sapphire instead of being only its reflections
sca = nt.nodes.new('ShaderNodeVolumeScatter'); setin(sca, 'Color', rgb('scol', '0.03,0.12,0.9')); setin(sca, 'Density', opt('scatter', MD['scatter'])); setin(sca, 'Anisotropy', opt('aniso', 0.4))
vadd = nt.nodes.new('ShaderNodeAddShader'); nt.links.new(vol.outputs['Volume'], vadd.inputs[0]); nt.links.new(sca.outputs['Volume'], vadd.inputs[1]); nt.links.new(vadd.outputs[0], out.inputs['Volume'])
glass.data.materials.append(mat)

# A faint line of light inside the glass, along the middle of the band. Its strength is what pulses in the loop.
CORE = opt('core', 0.0)              # the line of light along the middle of the band is off: the glass is lit from behind and below instead
LIT = opt('lit', 1.0)                # --lit 2.4 renders the same view with the light inside the glass turned up (the page fades between the two)
core = band('Light inside', 8, 12, scale=opt('corew', 0.045), sq=2.0)
cm = bpy.data.materials.new('Inner light'); cm.use_nodes = True; cn = cm.node_tree; cn.nodes.clear()
co = cn.nodes.new('ShaderNodeOutputMaterial'); em = cn.nodes.new('ShaderNodeEmission'); setin(em, 'Color', (0.25, 0.55, 1.0, 1)); setin(em, 'Strength', CORE)
cn.links.new(em.outputs['Emission'], co.inputs['Surface']); core.data.materials.append(cm)
core.visible_shadow = False
if CORE <= 0: core.hide_render = True

# ---------------------------------------------------------------- the studio: darkness and a few soft lights
wn = scene.world.node_tree if scene.world and scene.world.use_nodes else None
if wn is None:
    scene.world = bpy.data.worlds.new('Night'); scene.world.use_nodes = True; wn = scene.world.node_tree
wn.nodes.clear()
wo = wn.nodes.new('ShaderNodeOutputWorld'); mix = wn.nodes.new('ShaderNodeMixShader'); lp = wn.nodes.new('ShaderNodeLightPath')
amb = wn.nodes.new('ShaderNodeBackground'); setin(amb, 'Color', (0.004, 0.012, 0.05, 1)); setin(amb, 'Strength', opt('amb', 2.5))      # what the glass sees of the room
seen = wn.nodes.new('ShaderNodeBackground'); tc = wn.nodes.new('ShaderNodeTexCoord'); sep = wn.nodes.new('ShaderNodeSeparateXYZ'); ramp = wn.nodes.new('ShaderNodeValToRGB')
BGF, BGT = opt('bgfoot', 2.2), opt('bgtop', 3.2)                                                                             # the backdrop, lifted or lowered (1 and 1 = the first hero's night, which read as too dark)
ramp.color_ramp.elements[0].position = 0.0; ramp.color_ramp.elements[0].color = (0.0075 * BGF, 0.016 * BGF, 0.04 * BGF, 1)  # navy at the foot of the picture
ramp.color_ramp.elements[1].position = 1.0; ramp.color_ramp.elements[1].color = (0.0012 * BGT, 0.0022 * BGT, 0.006 * BGT, 1) # near black at the top
wn.links.new(tc.outputs['Window'], sep.inputs[0]); wn.links.new(sep.outputs[1], ramp.inputs[0]); wn.links.new(ramp.outputs[0], seen.inputs['Color'])
wn.links.new(lp.outputs['Is Camera Ray'], mix.inputs[0]); wn.links.new(amb.outputs[0], mix.inputs[1]); wn.links.new(seen.outputs[0], mix.inputs[2]); wn.links.new(mix.outputs[0], wo.inputs['Surface'])

def look(ob, target): ob.rotation_euler = (Vector(target) - ob.location).to_track_quat('-Z', 'Y').to_euler()

def light(name, loc, size, watts, color, target=(0, 0, 0)):
    ld = bpy.data.lights.new(name, 'AREA'); ld.shape = 'RECTANGLE'; ld.size, ld.size_y = size; ld.energy = watts; ld.color = color
    ob = bpy.data.objects.new(name, ld); scene.collection.objects.link(ob); ob.location = loc; look(ob, target); ob.visible_camera = False
    return ob

def softbox(name, loc, size, strength, color, target=(0, 0, 0), soft=2.0):
    """A sheet of light that is brightest in the middle and fades to nothing at its edges, so its reflection in the glass
    is a soft band with no outline (a plain lamp reflects as a hard-edged white shape). Never seen directly."""
    sx, sy = size[0] / 2, size[1] / 2
    me = bpy.data.meshes.new(name); me.from_pydata([(-sx, -sy, 0), (sx, -sy, 0), (sx, sy, 0), (-sx, sy, 0)], [], [(0, 1, 2, 3)])
    ob = bpy.data.objects.new(name, me); scene.collection.objects.link(ob); ob.location = loc; look(ob, target)
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree; n.nodes.clear()
    o = n.nodes.new('ShaderNodeOutputMaterial'); e = n.nodes.new('ShaderNodeEmission'); tc = n.nodes.new('ShaderNodeTexCoord'); mp = n.nodes.new('ShaderNodeMapping')
    gr = n.nodes.new('ShaderNodeTexGradient'); pw = n.nodes.new('ShaderNodeMath'); mul = n.nodes.new('ShaderNodeMath')
    gr.gradient_type = 'SPHERICAL'; mp.inputs['Location'].default_value = (-1, -1, 0); mp.inputs['Scale'].default_value = (2, 2, 0)   # across the sheet: -1..1 both ways
    pw.operation = 'POWER'; pw.inputs[1].default_value = soft; mul.operation = 'MULTIPLY'; mul.inputs[1].default_value = strength
    setin(e, 'Color', tuple(color) + (1.0,))
    n.links.new(tc.outputs['Generated'], mp.inputs['Vector']); n.links.new(mp.outputs['Vector'], gr.inputs['Vector']); n.links.new(gr.outputs['Fac'], pw.inputs[0])
    n.links.new(pw.outputs[0], mul.inputs[0]); n.links.new(mul.outputs[0], e.inputs['Strength']); n.links.new(e.outputs['Emission'], o.inputs['Surface'])
    me.materials.append(m); ob.visible_camera = False; ob.visible_shadow = False
    return ob, mul

KEY, STRIP, RIM, UNDER = opt('key', 1.0), opt('strip', 1.0), opt('rim', 1.0), opt('under', 1.0)
if opt('rig', 2, int) == 1:
    # The first rig (kept so the first hero can be made again): plain lamps, two of them thin strips.
    light('Sheet overhead', (-1.5, -2.6, 4.6), (7.0, 5.0), 260 * 0.2 * KEY, (0.80, 0.90, 1.0))
    light('Strip, front right', (2.2, -2.6, 3.0), (5.5, 0.14), 260 * 0.8 * STRIP, (0.95, 0.98, 1.0))
    light('Strip, left', (-3.4, -1.6, 0.6), (0.14, 4.5), 170 * 0.8 * STRIP, (0.80, 0.90, 1.0))
    light('Rim, behind left', (-3.2, 3.0, 1.6), (0.35, 3.6), 520 * RIM, (0.26, 0.50, 1.0))
    light('Rim, behind right', (3.4, 2.6, -1.2), (0.35, 3.6), 440 * RIM, (0.18, 0.42, 1.0))
    glow = light('Glow from below', (0.2, -0.8, -3.4), (6.0, 4.0), 170 * 0.7 * UNDER, (0.05, 0.2, 1.0)); GLOW = glow.data.energy
    def set_glow(k): glow.data.energy = GLOW * k
    def key_glow(f): glow.data.keyframe_insert('energy', frame=f)
else:
    # The studio: every light is a soft sheet, so nothing reflects as a hard white line. A broad one overhead for the sheen
    # on the faces, two long ones for the calm bands along the bevels, blue ones behind and below for the glow in the glass.
    softbox('Sheet overhead', (-1.5, -2.6, 4.6), (7.5, 5.5), 3.6 * KEY, (0.62, 0.80, 1.0), soft=1.4)
    softbox('Long sheet, front right', (2.4, -2.8, 3.0), (6.5, 1.3), 31.0 * STRIP, (0.88, 0.94, 1.0), soft=2.6)
    softbox('Long sheet, left', (-3.6, -1.8, 0.6), (1.3, 5.5), 22.0 * STRIP, (0.78, 0.88, 1.0), soft=2.6)
    softbox('Rim, behind left', (-3.2, 3.0, 1.6), (1.8, 4.2), 30.0 * RIM, (0.26, 0.50, 1.0), soft=2.0)
    softbox('Rim, behind right', (3.4, 2.6, -1.2), (1.8, 4.2), 25.0 * RIM, (0.18, 0.42, 1.0), soft=2.0)
    glow, glowmul = softbox('Glow from below', (0.2, -0.8, -3.4), (6.5, 4.5), 7.6 * UNDER, (0.05, 0.2, 1.0), soft=1.2); GLOW = glowmul.inputs[1].default_value
    def set_glow(k): glowmul.inputs[1].default_value = GLOW * k
    BACK = opt('back', MD['back'])
    if BACK > 0:
        # Light THROUGH the glass: soft sheets behind the sculpture as the camera sees it. The camera cannot see them and they
        # hardly show in reflections, but every ray that passes through the glass ends on one of them or on the dark between
        # them. That is what gives clear glass its colour against a dark background.
        import math as _m
        az, el = _m.radians(opt('az', 55.0)), _m.radians(opt('el', 18.0))
        cam_dir = Vector((_m.sin(az) * _m.cos(el), -_m.cos(az) * _m.cos(el), _m.sin(el)))          # from the sculpture towards the camera
        side = cam_dir.cross(Vector((0, 0, 1))).normalized(); upv = side.cross(cam_dir).normalized()
        for nm, off, size, strength, col in (('Behind, broad', (0.0, 0.25), (6.0, 4.6), 5.5, (0.42, 0.62, 1.0)), ('Behind, low and bright', (0.9, -1.5), (4.2, 2.0), 9.0, (0.55, 0.74, 1.0)), ('Behind, upper left', (-1.8, 1.7), (2.6, 2.2), 6.0, (0.34, 0.56, 1.0))):
            ob, _mul = softbox(nm, tuple(-cam_dir * 5.0 + side * off[0] + upv * off[1]), size, strength * BACK, col, soft=1.6)
            ob.visible_glossy = opt('backglossy', 0, int) > 0
    def key_glow(f): glowmul.inputs[1].keyframe_insert('default_value', frame=f)

# ---------------------------------------------------------------- CAMERA
# Where it stands is given as on a globe round the sculpture: --az degrees round it (0 = straight in front, + to the right),
# --el degrees above its middle, --dist metres away. --tx --tz move the point it looks at (right, up). --roll tilts it.
AZ, EL, DIST, LENS, ROLL = opt('az', 55.0), opt('el', 18.0), opt('dist', 4.55), opt('lens', 38.0), opt('roll', -32.0)
TX, TZ, FSTOP = opt('tx', 0.0), opt('tz', 0.0), opt('fstop', 0.8)      # a very wide aperture: the far loop and the near edge go a little soft
cd = bpy.data.cameras.new('Camera'); cam = bpy.data.objects.new('Camera', cd); scene.collection.objects.link(cam); scene.camera = cam
cd.lens = LENS; cd.sensor_width = 36.0; cd.clip_start = 0.05; cd.clip_end = 100
cd.dof.use_dof = FSTOP > 0; cd.dof.aperture_fstop = max(FSTOP, 0.1)
cd.shift_x, cd.shift_y = opt('sx', -0.205), opt('sy', 0.02)          # slides the picture sideways or up without changing the view: -sx puts the sculpture further right

def place(theta):
    """The camera at one moment of the loop (theta 0..2pi): it drifts round a small oval, always looking at the same point."""
    az = math.radians(AZ + 2.2 * math.sin(theta)); el = math.radians(EL + 1.1 * math.sin(theta + math.pi / 2)); d = DIST * (1 - 0.018 * math.cos(theta))
    target = Vector((TX, 0, TZ))
    cam.location = target + Vector((d * math.sin(az) * math.cos(el), -d * math.cos(az) * math.cos(el), d * math.sin(el)))
    look(cam, target); cam.rotation_euler.rotate_axis('Z', math.radians(ROLL))
    cd.dof.focus_distance = max(0.2, (cam.location - Vector((opt('fx', 0.1), opt('fy', -0.1), opt('fz', -0.1)))).length)

def moment(f):
    theta = 2 * math.pi * ((f - 1) % N) / N
    place(theta)
    pulse = math.sin(theta - 0.6) if not opt('steady', False, bool) else 0.0                                             # the light inside swells and settles once per loop
    setin(em, 'Strength', CORE * (1 + 0.32 * pulse) * LIT); set_glow((1 + 0.24 * pulse) * (1 + (LIT - 1) * 0.6))
    return theta

# Keyframes for the whole loop, so the saved scene plays by itself
scene.frame_start, scene.frame_end, scene.render.fps = 1, N, 24
if opt('save', None, str) or opt('frames', None, str):
    for f in range(1, N + 1):
        moment(f)
        cam.keyframe_insert('location', frame=f); cam.keyframe_insert('rotation_euler', frame=f); cd.dof.keyframe_insert('focus_distance', frame=f)
        em.inputs['Strength'].keyframe_insert('default_value', frame=f); key_glow(f)
scene.frame_set(FRAME); moment(FRAME)

# ---------------------------------------------------------------- output
def fmt(path):
    ims = scene.render.image_settings; ext = os.path.splitext(path)[1].lower()
    try: ims.media_type = 'IMAGE'
    except Exception: pass
    ims.file_format = {'.webp': 'WEBP', '.jpg': 'JPEG', '.avif': 'AVIF'}.get(ext, 'PNG'); ims.color_mode = 'RGB'
    if ext in ('.webp', '.jpg', '.avif'): ims.quality = opt('quality', 90, int)
    else: ims.color_depth = '8'; ims.compression = 30

save, still, frames = opt('save', None, str), opt('still', None, str), opt('frames', None, str)
if save:
    os.makedirs(os.path.dirname(os.path.abspath(save)), exist_ok=True); bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(save)); print('SAVED', save)
if still:
    os.makedirs(os.path.dirname(os.path.abspath(still)), exist_ok=True); fmt(still); scene.render.filepath = os.path.abspath(still)
    bpy.ops.render.render(write_still=True); print('STILL', still)
if frames:
    os.makedirs(os.path.abspath(frames), exist_ok=True); fmt('x.png')
    for f in range(opt('from', 1, int), opt('to', N, int) + 1):
        path = os.path.join(os.path.abspath(frames), 'f%04d.png' % f)
        if os.path.exists(path): continue                                       # a stopped run can be started again and carries on
        scene.frame_set(f); moment(f); scene.render.filepath = path; bpy.ops.render.render(write_still=True)
    print('FRAMES', frames)
