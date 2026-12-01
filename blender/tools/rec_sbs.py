"""Two rec_direct.py captures of the same scripted session, side by side and in step (each resampled to 60 fps on its
own clock), cropped to the glass (page x 560..1440), with a label over each half and the step captions underneath.
   Blender -b --factory-startup -P rec_sbs.py -- <dir A> <dir B> <out.mp4> <captions.json> <t0> <t1> <label A> <label B> [--still N]"""
import bpy, sys, os, json, glob
a = sys.argv[sys.argv.index('--') + 1:]
dA, dB, dst, cap, T0, T1, LA, LB = os.path.abspath(a[0]), os.path.abspath(a[1]), os.path.abspath(a[2]), json.load(open(a[3])), float(a[4]), float(a[5]), a[6], a[7]
STILL = int(a[a.index('--still') + 1]) if '--still' in a else None
FPS, X0, W, H = 60, 560, 880, 900
n = int((T1 - T0) * FPS)

def resample(src, tag):
    ts = json.load(open(os.path.join(src, 'log.json')))['frames']; seq = os.path.join(src, 'seq-' + tag); os.makedirs(seq, exist_ok=True)
    for f in glob.glob(os.path.join(seq, '*.jpg')): os.remove(f)
    j = 0
    for k in range(n):
        t = T0 + k / FPS
        while j + 1 < len(ts) and ts[j + 1] <= t: j += 1
        os.link(os.path.join(src, 'f%05d.jpg' % j), os.path.join(seq, 'r%05d.jpg' % k))
    return seq

sc = bpy.context.scene; se = sc.sequence_editor_create(); st = se.strips if hasattr(se, 'strips') else se.sequences
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 2 * W, H, 100
sc.render.fps = FPS; sc.frame_start, sc.frame_end = 1, n
sc.view_settings.view_transform = 'Standard'
try: sc.view_settings.look = 'None'
except Exception: pass

def strip(src, tag, ch, left):
    seq = resample(src, tag); files = sorted(os.listdir(seq))
    s = st.new_image(name=tag, filepath=os.path.join(seq, files[0]), channel=ch, frame_start=1, fit_method='ORIGINAL')
    for f in files[1:]: s.elements.append(f)
    # the 1440-wide page is centred on the 1760-wide frame (x 160..1600); move page x 560 to frame x 0 (left) or 880 (right)
    s.transform.offset_x = (0 if left else W) - X0 - (2 * W - 1440) / 2
    s.crop.min_x = X0                                           # nothing left of the glass's part of the page
    s.blend_type = 'ALPHA_OVER'
    return s

strip(dA, 'A', 1, True); strip(dB, 'B', 2, False)

def text(name, ch, body, f0, f1, x, y, size, ax='LEFT', ay='TOP'):
    try: tx = st.new_effect(name=name, type='TEXT', channel=ch, frame_start=f0, length=f1 - f0)
    except TypeError: tx = st.new_effect(name=name, type='TEXT', channel=ch, frame_start=f0, frame_end=f1)
    tx.text = body; tx.font_size = size; tx.location = (x, y); tx.anchor_x = ax; tx.anchor_y = ay
    for k, v in (('use_box', True), ('box_margin', 0.01), ('box_color', (0.01, 0.03, 0.08, 0.85)), ('color', (1, 1, 1, 1))):
        try: setattr(tx, k, v)
        except Exception: pass

text('labelA', 3, LA, 1, n + 1, 0.012, 0.975, 24)
text('labelB', 4, LB, 1, n + 1, 0.512, 0.975, 24)
for i, (s0, s1, body) in enumerate(cap):
    f0 = max(1, int((s0 - T0) * FPS) + 1); f1 = min(n + 1, int((s1 - T0) * FPS) + 1)
    if f1 > f0: text('cap%d' % i, 5 + i % 2, body, f0, f1, 0.5, 0.04, 26, 'CENTER', 'BOTTOM')
sc.render.use_sequencer = True
ims = sc.render.image_settings
if STILL is not None:
    ims.file_format = 'PNG'; sc.frame_set(STILL); sc.render.filepath = dst; bpy.ops.render.render(write_still=True); print('STILL', dst)
else:
    try: ims.media_type = 'VIDEO'
    except Exception: pass
    ims.file_format = 'FFMPEG'; ff = sc.render.ffmpeg; ff.format = 'MPEG4'; ff.codec = 'H264'; ff.constant_rate_factor = 'HIGH'; ff.gopsize = 60; ff.audio_codec = 'NONE'
    try: ff.ffmpeg_preset = 'GOOD'
    except Exception: pass
    sc.render.filepath = dst; bpy.ops.render.render(animation=True)
    made = sorted(glob.glob(os.path.splitext(dst)[0] + '*.mp4'), key=os.path.getmtime)
    if made and made[-1] != dst: os.replace(made[-1], dst)
    print('ENCODED', dst, os.path.getsize(dst), 'bytes', n, 'frames')
