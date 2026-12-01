"""How different are two pictures of the same view (run with Blender)?  Blender -b -P diff2.py -- a.png b.png [--out diff.png --gain 8]
Reports the difference on the glass in displayed brightness levels (0-255); --out writes the difference, multiplied by --gain."""
import bpy, sys
import numpy as np
argv = sys.argv[sys.argv.index('--') + 1:]
def opt(n, d=None, c=str): return c(argv[argv.index('--' + n) + 1]) if '--' + n in argv else d
def load(path):
    im = bpy.data.images.load(path); w, h = im.size; a = np.empty(w * h * 4, dtype=np.float32); im.pixels.foreach_get(a); bpy.data.images.remove(im)
    return a.reshape(h, w, 4)
A, Bm = load(argv[0]), load(argv[1])
L = lambda a: (0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]) * 255.0
la, lb = L(A), L(Bm); d = np.abs(la - lb); glass = (np.maximum(la, lb) > 30)
g = d[glass]
print('DIFF glass pixels %d: mean %.2f, 95%% %.1f, 99%% %.1f, 99.9%% %.1f, max %.0f; pixels differing by more than 20 levels: %d (%.2f%% of the glass)' % (glass.sum(), g.mean(), np.percentile(g, 95), np.percentile(g, 99), np.percentile(g, 99.9), g.max(), (g > 20).sum(), 100.0 * (g > 20).sum() / glass.sum()))
if opt('out'):
    k = opt('gain', 8.0, float); o = np.zeros_like(A); o[..., 0] = o[..., 1] = o[..., 2] = np.clip(d / 255.0 * k, 0, 1); o[..., 3] = 1
    im = bpy.data.images.new('diff', A.shape[1], A.shape[0]); im.pixels.foreach_set(o.ravel()); im.filepath_raw = opt('out'); im.file_format = 'PNG'; im.save()
