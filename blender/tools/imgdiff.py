"""Mean difference between pairs of pictures (all pixels, over the sculpture, share over 40 levels).
   Blender -b --factory-startup -P imgdiff.py -- <a.png> <b.png> [<c.png> <d.png> ...]"""
import bpy, sys
import numpy as np
a = sys.argv[sys.argv.index('--') + 1:]
def load(p):
    im = bpy.data.images.load(p); w, h = im.size; x = np.empty(w * h * 4, dtype=np.float32); im.pixels.foreach_get(x); return x.reshape(h, w, 4)[::-1, :, :3] * 255
for i in range(0, len(a), 2):
    A, B = load(a[i]), load(a[i + 1]); d = np.abs(A - B).mean(axis=2); m = (np.abs(B - B[:, :8].mean(axis=1, keepdims=True)).sum(axis=2) > 30)
    print('DIFF %-22s mean %.2f  over the sculpture %.2f  pixels >40 levels %.2f%%' % (a[i].split('/')[-1], d.mean(), d[m].mean() if m.any() else 0, (d > 40).mean() * 100))
