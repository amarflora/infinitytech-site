"""Colour of the sculpture in each picture: mean RGB, saturation, luminance percentiles and the share of pale highlight.
   The sculpture is wherever a pixel differs from its row's backdrop (left 12 columns).   Blender -b --factory-startup -P matstat.py -- <a.png> ..."""
import bpy, sys, colorsys
import numpy as np
a = sys.argv[sys.argv.index('--') + 1:]
def load(p):
    im = bpy.data.images.load(p); w, h = im.size; x = np.empty(w * h * 4, dtype=np.float32); im.pixels.foreach_get(x); return x.reshape(h, w, 4)[::-1, :, :3] * 255
for p in a:
    A = load(p); bg = np.median(A[:, :12], axis=1, keepdims=True); m = np.abs(A - bg).sum(axis=2) > 40
    P = A[m]; mx = P.max(axis=1); mn = P.min(axis=1); sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1), 0)
    lum = 0.2126 * P[:, 0] + 0.7152 * P[:, 1] + 0.0722 * P[:, 2]
    white = ((P.min(axis=1) > 170) & (sat < 0.35)).mean() * 100
    print('STAT %-34s mean RGB %3.0f %3.0f %3.0f  saturation %.2f  luminance p10/p50/p90 %3.0f/%3.0f/%3.0f  pale highlight %.2f%%' % (p.split('/')[-1], *P.mean(axis=0), sat.mean(), *np.percentile(lum, [10, 50, 90]), white))
