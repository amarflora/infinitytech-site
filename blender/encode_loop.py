"""Turns the numbered frames of the hero loop (made by infinity_hero.py --frames) into a WebM and an MP4, with Blender's own encoder.

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P encode_loop.py -- --frames out/frames --out out/hero-loop --n 192

Writes <out>.webm (VP9) and <out>.mp4 (H.264), both silent, 24 frames a second. --crf picks the quality step for both
(HIGH, MEDIUM, LOW, VERYLOW); --webm / --mp4 make only that one.
"""
import bpy, sys, os, glob

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def opt(name, default=None, cast=str):
    if '--' + name in argv:
        if cast is bool: return True
        return cast(argv[argv.index('--' + name) + 1])
    return default

frames = os.path.abspath(opt('frames')); out = os.path.abspath(opt('out')); crf = opt('crf', 'MEDIUM')
files = sorted(glob.glob(os.path.join(frames, 'f*.png'))); n = opt('n', len(files), int); files = files[:n]
assert files, 'no frames in ' + frames

scene = bpy.context.scene
img = bpy.data.images.load(files[0]); w, h = img.size
scene.render.resolution_x, scene.render.resolution_y, scene.render.resolution_percentage = w, h, 100
scene.render.fps = 24; scene.frame_start, scene.frame_end = 1, len(files)
scene.view_settings.view_transform = 'Standard'                       # the frames are finished pictures: no second look applied
try: scene.view_settings.look = 'None'
except Exception: pass
se = scene.sequence_editor_create()
strips = se.strips if hasattr(se, 'strips') else se.sequences
strip = strips.new_image(name='loop', filepath=files[0], channel=1, frame_start=1)
for f in files[1:]: strip.elements.append(os.path.basename(f))
scene.render.use_sequencer = True

def encode(container, codec, ext):
    ims = scene.render.image_settings
    try: ims.media_type = 'VIDEO'
    except Exception: pass
    ims.file_format = 'FFMPEG'
    ff = scene.render.ffmpeg
    ff.format = container; ff.codec = codec; ff.constant_rate_factor = crf; ff.gopsize = 48; ff.audio_codec = 'NONE'
    try: ff.ffmpeg_preset = 'GOOD'
    except Exception: pass
    scene.render.filepath = out + ext
    bpy.ops.render.render(animation=True)
    # Blender may add the frame range to the name; put the file where it was asked for
    made = sorted(glob.glob(out + '*' + ext), key=os.path.getmtime)
    if made and made[-1] != out + ext: os.replace(made[-1], out + ext)
    print('ENCODED', out + ext, os.path.getsize(out + ext), 'bytes')

if not opt('mp4', False, bool): encode('WEBM', 'WEBM', '.webm')
if not opt('webm', False, bool): encode('MPEG4', 'H264', '.mp4')
