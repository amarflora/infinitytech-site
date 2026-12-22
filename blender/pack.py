"""Packs the two simulations (tiles.py) into home/records.bin, a list of 16-bit whole numbers:

  8 numbers   tiles in the film, their keys in all, frames in one period, rows and lanes in it, tiles in the four heaps, in the tray, phase of the rows
  per tile    first key, number of keys, pipe, row (may lie outside 0..27: that row belongs to a neighbouring period), lane (+8: a repeat, lying on the tile of that place)
  per key     time in 1/8 frame, times two, plus one if the tile falls freely from here to the next key; place across, up, along (1/400 of a simulation unit), turn x, y, z, w (1/32767)
  heaps, tray place and turn of each tile at rest, how open to the sky it lies (0-255)

  python pack.py fall.npz heaps.npz records.bin"""
import numpy as np, sys
from itertools import product
SCALE, GATE, AFTER, ROWS, LANES, RAW = 400, 13, 76.8, 28, 8, 3.3  # the film is needed as far as GATE: from there to the first gate (AFTER) the tiles only ride along
d = np.load(sys.argv[1]); P, gen, idx, born, pipe, per = d['P'], d['gen'], d['idx'], d['born'], d['pipe'], float(d['period']); F = 60
frames = round(per*F); assert abs(frames-per*F) < 1e-6
def turn(q):            # simulation axes to the page's: right, up, towards the viewer
    h = np.sqrt(.5); return qmul(np.array([0, 0, h, h]), q)
def qmul(a, b):         # w, x, y, z in; x, y, z, w out
    aw, ax, ay, az = a; w, x, y, z = b[..., 0], b[..., 1], b[..., 2], b[..., 3]
    return np.stack([aw*x+ax*w+ay*z-az*y, aw*y-ax*z+ay*w+az*x, aw*z+ax*y-ay*x+az*w, aw*w-ax*x-ay*y-az*z], -1)
place = lambda p: np.stack([-p[..., 0], p[..., 2], p[..., 1]], -1)
RIDE = (AFTER-GATE)/RAW*F; G = 1; mine = [k for k in range(P.shape[1]) if gen[k] == G]; N = len(mine); keys, info = [], []; cross = []
for k in mine:
    f0 = int(np.ceil(born[k]*F))-5; y = P[:, k, 1]; f1 = next(f for f in range(f0, P.shape[0]-1) if y[f+1] >= GATE); a = (GATE-y[f1])/(y[f1+1]-y[f1])
    pos, q = place(P[f0:f1+2, k, :3]), turn(P[f0:f1+2, k, 3:]).copy()
    for i in range(1, len(q)):
        if q[i]@q[i-1] < 0: q[i] = -q[i]
    pos[-1] = pos[-2]+(pos[-1]-pos[-2])*a; q[-1] = q[-2]+(q[-1]-q[-2])*a; q /= np.linalg.norm(q, axis=1)[:, None]
    t = np.arange(f0, f1+2, dtype=float); t[-1] = f1+a; t -= G*frames; cross.append(t[-1]); at, air = [0], []; n = len(t)
    def fits(i, j):                           # can everything from i to j be told from its two ends? 0 no, 1 as a straight move, 2 as a free fall
        u = t[i+1:j]; k = (u-t[i])/(t[j]-t[i]); c = min(1, float(q[i]@q[j])); th = np.arccos(c); r = q[i]*(1-k)[:, None]+q[j]*k[:, None] if th < 1e-3 else (np.sin((1-k)*th)[:, None]*q[i]+np.sin(k*th)[:, None]*q[j])/np.sin(th)
        r /= np.linalg.norm(r, axis=1)[:, None]
        if np.abs((r*q[i+1:j]).sum(1)).min() < np.cos(np.radians(3.5)/2): return 0
        e = pos[i]+(pos[j]-pos[i])*k[:, None]-pos[i+1:j]
        if np.abs(e).max() < .05: return 1
        e[:, 1] += 30.4*(u-t[i])*(t[j]-u)/F/F; return 2 if np.abs(e).max() < .05 else 0
    while at[-1] < n-1:                       # as few keys as keep every frame within a fiftieth of the tile's width
        i = at[-1]; best, kind = i+1, 1; j = i+2; miss = 0
        while j < n and miss < 5:
            if (f := fits(i, j)): best, kind, miss = j, f, 0
            else: miss += 1
            j += 1
        at.append(best); air.append(kind-1)
    info.append([len(keys), len(at), int(pipe[k])]); keys += [[round(t[i]*8)*2+(air+[0])[m]]+[round(v*SCALE) for v in pos[i]]+[round(v*32767) for v in q[i]] for m, i in enumerate(at)]
    keys[-1][0] += round(RIDE*8)*2; keys[-1][3] += round((AFTER-GATE)*SCALE)
print('speed along where the film stops: from', round(min((P[int(c+G*frames), k, 1]-P[int(c+G*frames)-6, k, 1])*10 for c, k in zip(cross, mine)), 2), 'to', round(max((P[int(c+G*frames), k, 1]-P[int(c+G*frames)-6, k, 1])*10 for c, k in zip(cross, mine)), 2))
cross = np.array(cross); X = np.array([-P[int(np.floor(c+G*frames)), k, 0] for c, k in zip(cross, mine)]); Z = np.array([P[int(np.floor(c+G*frames)), k, 2] for c, k in zip(cross, mine)])
# the repeats: the tiles that lie highest as they come to the first check, spread over the period
REPEATS = 30; rng = np.random.default_rng(5); order = np.argsort(cross % frames); rep = set()
for part in np.array_split(order, REPEATS): rep.add(int(part[np.argmax(Z[part])]))
gaps = set()
while len(gaps) < ROWS*LANES-(N-REPEATS):
    s = int(rng.integers(ROWS*LANES)); r = s//LANES
    if all(abs(g//LANES-r) > 1 for g in gaps) and 0 < s % LANES < LANES-1: gaps.add(s)
slots = [s for s in range(ROWS*LANES) if s not in gaps]; rest = [i for i in order if int(i) not in rep]
best = None                                    # which place in the rows, so that nothing has to move far
for shift in range(-14, 15):
    r = np.array([(slots[(j+shift) % len(slots)]//LANES)+ROWS*((j+shift)//len(slots)) for j in range(len(rest))]); w = cross[rest] % frames; off = w-r*frames/ROWS; c = float(np.median(off)); m = np.abs(off-c)
    if best is None or m.max()+m.mean()*2 < best[0]: best = (m.max()+m.mean()*2, shift, c, m)
_, shift, phase, m = best; print('rows: shift', shift, 'phase', round(phase, 1), 'frames; tiles move along by at most', round(m.max()/60*4.8/1.38, 1), 'rows, mean', round(m.mean()/60*4.8/1.38, 2))
row, lane = np.zeros(N, int), np.zeros(N, int); by = {}
for j, i in enumerate(rest): s = slots[(j+shift) % len(slots)]; by.setdefault((s//LANES)+ROWS*((j+shift)//len(slots)), []).append((int(i), s % LANES))
for r, l in by.items():                        # in a row: from left to right as they came
    for (i, _), c in zip(sorted(l, key=lambda v: X[v[0]]), sorted(v[1] for v in l)): row[i], lane[i] = r, c
print('across by at most', round(float(np.abs(X[rest]-(lane[rest]-(LANES-1)/2)*1.845).max()), 2), 'mean', round(float(np.abs(X[rest]-(lane[rest]-(LANES-1)/2)*1.845).mean()), 2), 'of a lane of 1.845')
row += (np.floor_divide(cross, frames).astype(int))*ROWS
taken = set()
for i in rep:
    c = [(abs(row[j]-(cross[i]-phase)*ROWS/frames)*1.38+abs(X[i]-(lane[j]-(LANES-1)/2)*1.845), j) for j in map(int, rest) if j not in taken]; _, j = min(c); taken.add(j); row[i], lane[i] = row[j], lane[j]+8
H = np.load(sys.argv[2]); hp, hq, heap = place(H['P'][:, :3]), turn(H['P'][:, 3:]), H['heap']; still = []
for k in range(len(hp)):
    near = hp[np.hypot(hp[:, 0]-hp[k, 0], hp[:, 2]-hp[k, 2]) < 1.1]; above = np.clip(near[:, 1]-hp[k, 1], 0, None).sum(); o = float(np.exp(-above*.42)); p = hp[k].copy()
    if heap[k] == 4: p[2] -= 80
    else: p[0] += (heap[k]-1.5)*12.2
    still.append([round(v*SCALE) for v in p]+[round(v*32767) for v in hq[k]]+[round(o*255)])
head = [N, len(keys), frames, ROWS, LANES, int((heap < 4).sum()), int((heap == 4).sum()), round((phase+RIDE)*8)]
flat = head+[v for i in range(N) for v in info[i]+[int(row[i]), int(lane[i])]]+[v for k in keys for v in k]+[v for s in still for v in s]
a = np.array(flat); a = np.where(a > 32767, a-65536, a); assert a.min() >= -32768 and a.max() <= 32767, (a.min(), a.max()); a.astype('<i2').tofile(sys.argv[3])
print(N, 'tiles,', len(keys), 'keys,', len(flat)*2//1024, 'KB; in the film for', round(float(min(cross)/60), 1), 'to', round(float(max(cross)/60), 1), 's; hidden in the heaps', int(sum(s[7] < 40 for s in still)))
