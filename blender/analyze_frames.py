"""Measures how steady a rendered frame sequence is (run with Blender, which brings numpy).

    Blender -b --factory-startup -P analyze_frames.py -- --frames DIR [--n 192] [--out report.json]

For each pair of neighbouring frames it measures how much the picture changes (motion plus noise), and for each
triple how much that change itself changes (which smooth motion barely does and flicker does a lot). It also looks at
a part of the picture where nothing moves (the dark field on the left), where any change at all is render noise, and
counts "sparkles": points that jump brighter or darker for a single frame and come back.
Brightness is on a 0-255 scale as displayed.
"""
import bpy, sys, os, glob, json
import numpy as np
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
def opt(n, d=None, c=str): return c(argv[argv.index('--' + n) + 1]) if '--' + n in argv else d
files = sorted(glob.glob(os.path.join(opt('frames'), 'f*.png')))[:opt('n', 100000, int)]
def lum(path):
    im = bpy.data.images.load(path); w, h = im.size
    a = np.empty(w * h * 4, dtype=np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im)
    a = a.reshape(h, w, 4)[::-1]                       # top row first; values as stored in the file (display-referred)
    return (0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]) * 255.0
F = [lum(files[0]), lum(files[1])]; h, w = F[0].shape
glass = np.zeros((h, w), bool)
for f in F: glass |= f > 12.0
ys, xs = np.where(glass); bx0, bx1, by0, by1 = xs.min(), xs.max(), ys.min(), ys.max()
still = (slice(int(h * 0.2), int(h * 0.8)), slice(int(w * 0.04), int(w * 0.30)))     # the dark field left of the sculpture: nothing there moves
d1, d2, bg, sparks, hi = [], [], [], [], []
prev2, prev = None, F[0]
for i in range(1, len(files) + 1):                     # the last step wraps round to frame 1, to test the loop's join
    cur = lum(files[i % len(files)]) if i >= 2 else F[1]
    g = (slice(by0, by1 + 1), slice(bx0, bx1 + 1))
    d = np.abs(cur[g] - prev[g]); d1.append(float(d.mean())); bg.append(float(np.abs(cur[still] - prev[still]).mean()))
    hi.append(float(np.abs(cur[g] - prev[g])[np.maximum(cur[g], prev[g]) > 200].mean()) if (np.maximum(cur[g], prev[g]) > 200).any() else 0.0)
    if prev2 is not None:
        d2.append(float(np.abs(cur[g] - 2 * prev[g] + prev2[g]).mean()))
        sparks.append(int(((np.abs(prev[g] - prev2[g]) > 20) & (np.abs(cur[g] - prev2[g]) < 8)).sum()))
    prev2, prev = prev, cur
med = lambda v: float(np.median(v))
rep = dict(frames=len(files), size=[w, h], sculpture_box=[int(bx0), int(by0), int(bx1), int(by1)],
           change_per_frame=dict(median=med(d1[:-1]), max=max(d1[:-1])), change_of_change=dict(median=med(d2), max=max(d2)),
           flicker_ratio=med(d2) / max(med(d1[:-1]), 1e-6), still_field_noise=dict(median=med(bg), max=max(bg)),
           bright_highlight_change=dict(median=med(hi), max=max(hi)), sparkles_per_frame=dict(median=med(sparks), max=max(sparks)),
           loop_join=dict(change_last_to_first=d1[-1], typical=med(d1[:-1])))
print('REPORT ' + json.dumps(rep))
if opt('out'): json.dump(dict(rep, d1=d1, d2=d2, bg=bg, sparks=sparks), open(opt('out'), 'w'))
