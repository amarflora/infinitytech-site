"""The records on the home page, moved by real physics (Bullet, the engine inside Blender).

  Blender -b --factory-startup -P tiles.py -- fall  fall.npz     tiles pour from four pipes on to a chute and ride away on a belt
  Blender -b --factory-startup -P tiles.py -- heaps heaps.npz    tiles dropped in five heaps, once they have come to rest

pack.py turns both into home/records.bin. 1 unit here is 1/60 of the site's unit.
X across, Y along the belt (0 is the foot of the chute), Z up from the belt."""
import bpy, sys, math, random, time
import numpy as np
from mathutils import Quaternion, Vector
mode, out = sys.argv[sys.argv.index('--')+1:][:2]
FPS, SUB, GRAVITY = 60, 10, 60.8
TILE = (1.56, .22, .99)                      # wide, thick, high; the face looks along Y
RAW, SPEED, PITCH, ROWS, LANES = 3.3, 4.8, 1.38, 28, 8 # the slow belt under the heap; the faster one behind the first gate, and the rows on it
PERIOD = ROWS*PITCH/SPEED                    # after this the film starts again
COUNT = 246                                  # tiles in one period: 216 in rows, 30 repeats
PIPES, INWARD, HALF, TOP = (-8.4, -2.9, 2.9, 8.4), (.62, .4, -.4, -.62), 7.4, 12   # half the width of the belt, and of the top of the slide
random.seed(11)
sc = bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
SECS = 25 if mode == 'fall' else 9
sc.render.fps = FPS; frames = int(SECS*FPS); sc.frame_start = 1; sc.frame_end = frames; sc.gravity = (0, 0, -GRAVITY)
bpy.ops.rigidbody.world_add(); w = sc.rigidbody_world; w.substeps_per_frame = SUB; w.solver_iterations = 24; w.point_cache.frame_end = frames+1

def mesh(name, verts, faces):
    m = bpy.data.meshes.new(name); m.from_pydata(verts, [], faces); m.update(); o = bpy.data.objects.new(name, m); sc.collection.objects.link(o); return o
def box(name, size, at):
    x, y, z = (s/2 for s in size); v = [(a*x, b*y, c*z) for a in (-1, 1) for b in (-1, 1) for c in (-1, 1)]
    o = mesh(name, v, [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]); o.location = at; return o
def body(obs, kind, shape, friction, bounce, margin=.0):
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs: o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]; bpy.ops.rigidbody.objects_add(type=kind)
    for o in obs:
        r = o.rigid_body; r.collision_shape = shape; r.friction = friction; r.restitution = bounce; r.use_margin = True; r.collision_margin = margin
        if kind == 'ACTIVE': r.mass = 1; r.use_deactivation = False; r.linear_damping = .02; r.angular_damping = .06
def tiles(n, friction=.3, drag=.02):
    base = box('tile', TILE, (0, 0, 0)); me = base.data; bpy.data.objects.remove(base); obs = []
    for k in range(n): o = bpy.data.objects.new('t%d' % k, me); sc.collection.objects.link(o); o.rotation_mode = 'QUATERNION'; obs.append(o)
    body(obs, 'ACTIVE', 'BOX', friction, .18, .015)
    for o in obs: o.rigid_body.linear_damping = drag
    return obs
def steady(obs):                             # constant speeds, no easing
    for o in obs:
        ad = o.animation_data
        for c in ad.action.layers[0].strips[0].channelbag(ad.action_slot).fcurves:
            for kp in c.keyframe_points: kp.interpolation = 'CONSTANT' if 'kinematic' in c.data_path else 'LINEAR'
def film(obs, first, last):
    P = np.zeros((last-first+1, len(obs), 7), np.float32); t0 = time.time()
    for f in range(1, last+1):
        sc.frame_set(f)
        if f < first: continue
        dg = bpy.context.evaluated_depsgraph_get()
        for k, o in enumerate(obs): l, q, _ = o.evaluated_get(dg).matrix_world.decompose(); P[f-first, k] = (l.x, l.y, l.z, q.w, q.x, q.y, q.z)
    print('filmed', len(obs), 'tiles,', last, 'frames in', round(time.time()-t0, 1), 's'); return P

if mode == 'heaps':
    # four heaps on the lowest floor of the warehouse, one from each system, and the repeats in their tray
    body([box('floor', (90, 60, 2), (0, 0, -1)), box('tray', (30, 30, 2), (0, 80, -1))], 'PASSIVE', 'BOX', .55, .05)
    body([box('w', (.4, 8, 6), (s*5.2, 80, 2)) for s in (-1, 1)]+[box('w', (12, .4, 6), (0, 80+s*3.2, 2)) for s in (-1, 1)], 'PASSIVE', 'BOX', .2, .1)
    where = [(k, (k-1.5)*12.2, 0) for k in range(4) for _ in range(165)]+[(4, 0, 80) for _ in range(46)]
    obs = tiles(len(where), .8, .97); n = {}                       # let down slowly, three at a time, so that they pile up
    for o, (k, x, y) in zip(obs, where):
        i = n[k] = n.get(k, -1)+1; a = i*2.094+(i//3)*.7; d = random.uniform(1.1, 2.2)*(1 if k < 4 else 1.2)
        o.location = (x+d*math.cos(a), y+d*math.sin(a)*1.25, 2+i//3*2.1); o.rotation_quaternion = Quaternion([random.gauss(0, 1) for _ in range(4)]).normalized()
    P = film(obs, frames-20, frames); np.savez(out, P=P[-1], still=np.abs(P[-1, :, :3]-P[0, :, :3]).max(), heap=np.array([k for k, *_ in where])); print('moved in the last third of a second:', float(np.abs(P[-1, :, :3]-P[0, :, :3]).max())); sys.exit()

# the chute: steep and wide at the top, level and as wide as the belt at the foot
def chute(y): return 7.2*min(1, max(0, -y/26))**1.85
ys = [-29+29.4*i/48 for i in range(49)]
top = [(x, y, chute(y)+.1) for y in ys for x in (-14, 14)]; low = [(x, y, chute(y)-1.6-(1.2 if y < -1 else 0)) for y in ys for x in (-14, 14)]
n = len(top); f = []
for i in range(48):
    a = 2*i; f += [(a, a+1, a+3, a+2), (n+a, n+a+2, n+a+3, n+a+1), (a, a+2, n+a+2, n+a), (a+1, n+a+1, n+a+3, a+3)]
body([mesh('chute', top+low, f+[(0, n, n+1, 1), (n-2, n-1, 2*n-1, 2*n-2)])], 'PASSIVE', 'MESH', .23, .12)
line = [(-34, TOP), (-19, TOP), (-5, HALF), (80, HALF)]; walls = []
for s in (-1, 1):
    for (y0, a), (y1, b) in zip(line, line[1:]):
        v = [(s*(a if y == y0 else b)+s*d, y, z) for y in (y0, y1) for d in (0, 3) for z in (-3, 40)]
        walls.append(mesh('guard', v, [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]))
body(walls, 'PASSIVE', 'CONVEX_HULL', .05, .15); body([box('back', (30, 2, 40), (0, -30, 20))], 'PASSIVE', 'BOX', .05, .15)
long = 160+SPEED*SECS; belt = box('belt', (30, long, 2), (0, 0, -1)); body([belt], 'PASSIVE', 'BOX', .62, .05); belt.rigid_body.kinematic = True
belt.location.y = 70-long/2; belt.keyframe_insert('location', frame=0); belt.location.y = 70-long/2+RAW*(frames+1)/FPS; belt.keyframe_insert('location', frame=frames+1)

# which tile leaves which pipe, and when. Every period is the same, with a short pause where the film is joined
PAUSE, plan = .3, []
for p in range(4):                           # they come in bursts of six or seven, each pipe in its own time
    n = COUNT//4+(p < COUNT % 4); bursts = 9; shift = random.random()
    for b in range(bursts):
        m = n//bursts+(b < n % bursts); t = (b+(shift+random.uniform(-.18, .18)) % 1*.35+.04)*(PERIOD-PAUSE-.1)/bursts
        plan += [(PAUSE+t+q*random.uniform(.088, .125), p) for q in range(m)]
plan.sort(); pipe = [p for _, p in plan]; assert plan[-1][0] < PERIOD, plan[-1]
rnd = [[random.random() for _ in range(9)] for _ in range(COUNT)]
born = []; last = {}
for g in range(int(math.ceil(SECS/PERIOD))):
    for i, (u, _) in enumerate(plan):
        t = g*PERIOD+u; t = max(t, last.get(pipe[i], -1)+.085); last[pipe[i]] = t
        if t < SECS-.2: born.append((g, i, t))
obs = tiles(len(born)); V0 = 17.
for k, (g, i, t) in enumerate(born):
    o, r = obs[k], rnd[i]; f0 = t*FPS+1; down = Vector((INWARD[pipe[i]], .3, -1)).normalized()   # the pipes point at each other, so that the streams meet
    q = down.to_track_quat('Y', 'X') @ Quaternion((1, 0, 0), (r[0]-.5)*.5) @ Quaternion((0, 1, 0), r[1]*2*math.pi)
    end = Vector((PIPES[pipe[i]]+(r[2]-.5)*.24, -25.2+(r[3]-.5)*.24, 16.2+(r[4]-.5)*.6)); spin = Quaternion(Vector((r[5]-.5, r[6]-.5, r[7]-.5)).normalized(), .36*(r[8]-.3))
    for at, place, turn in ((f0-6, end-down*V0*6/FPS, q), (f0, end, spin @ q)):
        o.location = place; o.rotation_quaternion = turn; o.keyframe_insert('location', frame=at); o.keyframe_insert('rotation_quaternion', frame=at)
    o.rigid_body.kinematic = True; o.keyframe_insert('rigid_body.kinematic', frame=0); o.rigid_body.kinematic = False; o.keyframe_insert('rigid_body.kinematic', frame=int(math.ceil(f0)))
    if f0 > 8: o.location = (200+k*3, 0, 200); o.keyframe_insert('location', frame=f0-7)   # out of the way until its turn
steady(obs+[belt]); P = film(obs, 1, frames)
np.savez(out, P=P, gen=np.array([b[0] for b in born]), idx=np.array([b[1] for b in born]), born=np.array([b[2] for b in born]), pipe=np.array([pipe[b[1]] for b in born]), period=PERIOD, fps=FPS)
