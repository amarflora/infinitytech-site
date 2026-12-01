"""Live picture measured against the Blender still over the still's sculpture mask (mean colour, brightness percentiles).
   Blender -b --factory-startup -P cmpstat.py -- <still.png> <live1.png> [<live2.png> ...]"""
import bpy, sys
import numpy as np
def load(path):
    im = bpy.data.images.load(path); w, h = im.size; a = np.empty(w * h * 4, dtype=np.float32); im.pixels.foreach_get(a); return a.reshape(h, w, 4)[::-1, :, :3] * 255.0
args = sys.argv[sys.argv.index('--') + 1:]
ref = load(args[0]); bg = ref[:, :12, :].mean(axis=1, keepdims=True)
mask = (np.abs(ref - bg).sum(axis=2) > 40)                    # the sculpture: where the still differs from its own backdrop
def stats(a, name):
    px = a[mask]; lum = px @ np.array([0.2126, 0.7152, 0.0722]); mx = px.max(axis=1); mn = px.min(axis=1); sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1), 0)
    q = lambda v, p: np.percentile(v, p)
    print('%-22s mean rgb %3.0f %3.0f %3.0f | lum p10 %3.0f p50 %3.0f p90 %3.0f p99 %3.0f | blue p10 %3.0f p50 %3.0f p90 %3.0f | g/b %.2f r/b %.2f | sat %.2f' % (name, px[:, 0].mean(), px[:, 1].mean(), px[:, 2].mean(), q(lum, 10), q(lum, 50), q(lum, 90), q(lum, 99), q(px[:, 2], 10), q(px[:, 2], 50), q(px[:, 2], 90), px[:, 1].mean() / px[:, 2].mean(), px[:, 0].mean() / px[:, 2].mean(), sat.mean()))
stats(ref, 'STAT Blender still')
for p in args[1:]:
    a = load(p)
    if a.shape == ref.shape: stats(a, 'STAT ' + p.split('/')[-1][:17])
