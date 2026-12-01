"""Turns a rec.py capture into a constant 60-frames-a-second MP4 with captions, using Blender's own video tools.
   Blender -b --factory-startup -P rec_encode.py -- <capture dir> <out.mp4> <captions.json>"""
import bpy, sys, os, json, glob
a = sys.argv[sys.argv.index('--') + 1:]; src, dst, cap = os.path.abspath(a[0]), os.path.abspath(a[1]), json.load(open(a[2])); W0, W1 = (float(a[3]), float(a[4])) if len(a) > 4 else (None, None); RW, RH = (int(a[5]), int(a[6])) if len(a) > 6 else (1440, 900)
L = json.load(open(os.path.join(src, 'log.json'))); ts = L['frames']; FPS = 60
seq = os.path.join(src, 'seq'); os.makedirs(seq, exist_ok=True)
for f in glob.glob(os.path.join(seq, '*.jpg')): os.remove(f)
t0, t1 = ts[0], ts[-1]
if W0 is not None: t0, t1 = max(t0, W0), min(t1, W1)
n = int((t1 - t0) * FPS); j = 0
for k in range(n):                                    # each output frame shows the newest captured frame at that moment
    t = t0 + k / FPS
    while j + 1 < len(ts) and ts[j + 1] <= t: j += 1
    os.link(os.path.join(src, 'f%05d.jpg' % j), os.path.join(seq, 'r%05d.jpg' % k))
sc = bpy.context.scene; se = sc.sequence_editor_create(); st = se.strips if hasattr(se, 'strips') else se.sequences
files = sorted(os.listdir(seq)); im = st.new_image(name='page', filepath=os.path.join(seq, files[0]), channel=1, frame_start=1)
for f in files[1:]: im.elements.append(f)
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = RW, RH, 100
sc.render.fps = FPS; sc.frame_start, sc.frame_end = 1, n
sc.view_settings.view_transform = 'Standard'
try: sc.view_settings.look = 'None'
except Exception: pass
for i, (s0, s1, text) in enumerate(cap):              # captions: [start s, end s, text] measured from the first frame
    f0 = max(1, int((s0 - t0) * FPS) + 1); f1 = min(n, int((s1 - t0) * FPS) + 1)
    try: tx = st.new_effect(name='cap%d' % i, type='TEXT', channel=2 + i % 2, frame_start=f0, length=f1 - f0)
    except TypeError: tx = st.new_effect(name='cap%d' % i, type='TEXT', channel=2 + i % 2, frame_start=f0, frame_end=f1)
    tx.text = text; tx.font_size = 26 if RW > 1000 else 30; tx.location = (0.04, 0.045); tx.anchor_x = 'LEFT'; tx.anchor_y = 'BOTTOM'
    for k, v in (('use_box', True), ('box_margin', 0.012), ('box_color', (0.01, 0.03, 0.08, 0.82)), ('color', (1, 1, 1, 1))):
        try: setattr(tx, k, v)
        except Exception: pass
sc.render.use_sequencer = True
ims = sc.render.image_settings
try: ims.media_type = 'VIDEO'
except Exception: pass
ims.file_format = 'FFMPEG'; ff = sc.render.ffmpeg; ff.format = 'MPEG4'; ff.codec = 'H264'; ff.constant_rate_factor = 'HIGH'; ff.gopsize = 60; ff.audio_codec = 'NONE'
try: ff.ffmpeg_preset = 'GOOD'
except Exception: pass
sc.render.filepath = dst; bpy.ops.render.render(animation=True)
made = sorted(glob.glob(os.path.splitext(dst)[0] + '*.mp4'), key=os.path.getmtime)
if made and made[-1] != dst: os.replace(made[-1], dst)
print('ENCODED', dst, os.path.getsize(dst), 'bytes', n, 'frames')
