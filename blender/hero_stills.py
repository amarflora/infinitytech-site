"""The hero's first-frame stills, taken from the live sculpture itself (hero3d.js), so the picture that loads first and the
live glass that takes over from it are the same material, pixel for pixel, and the hand-over cannot be seen.

    python3 blender/hero_stills.py [page URL] [output folder]
    (defaults: http://localhost:8790/index.html and blender/out; serve the site first, e.g. python3 -m http.server 8790)

For each framing it opens the page in headless Chrome at exactly the picture's shape, so the live picture's box is the
whole window and nothing is cropped; hides the words, the header, the old still, and the grain and shade that the page
lays over both; stops the sculpture at rest (no sway, no pointer); and saves the window as WebP:

    hero-glass.webp           2880 x 1800   wide screens            1440 x 900 at 2x
    hero-glass-1920.webp      1920 x 1200   wide screens, smaller   1440 x 900 at 4/3
    hero-glass-43.webp        2048 x 1536   screens nearer 4:3      1024 x 768 at 2x
    hero-glass-portrait.webp  1200 x 1500   phones, upright         800 x 1000 at 1.5x

The window's shape picks the same camera the still would (hero3d.js reads the framing from the picture the page chose),
and the page's own background gradient is the one behind the glass. og-glass.jpg (the link preview) is not made here:
it is still the Blender render (render_site_stills.sh). Copy the results into img/ and bump the asset version tag.
Needs Google Chrome and a GPU (the live sculpture does not run on software WebGL).
"""
import os, sys, json, time, base64, queue, shutil, tempfile, threading, subprocess

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://localhost:8790/index.html'
OUT = os.path.abspath(sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), 'out'))
CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
QUALITY = 90                                       # the same WebP quality as the Blender stills
SHOTS = [('hero-glass.webp', 1440, 900, 2.0), ('hero-glass-1920.webp', 1440, 900, 4 / 3),
         ('hero-glass-43.webp', 1024, 768, 2.0), ('hero-glass-portrait.webp', 800, 1000, 1.5)]
HIDE = ('.hero-stage, .top, .skip, .hero-art { visibility: hidden !important; }'
        ' .hero-media::before, .hero-media::after { display: none !important; }'
        ' .hero-canvas { transition: none !important; }')


class Chrome:
    """Headless Chrome driven over --remote-debugging-pipe (DevTools messages on fds 3 and 4, no websocket needed)."""
    def __init__(self, w, h):
        self.profile = tempfile.mkdtemp(prefix='hero-stills-')
        r1, w1 = os.pipe(); r2, w2 = os.pipe()
        def child():
            a = os.dup(r1); b = os.dup(w2); os.dup2(a, 200); os.dup2(b, 201); os.dup2(200, 3); os.dup2(201, 4)
        self.p = subprocess.Popen([CHROME, '--headless=new', '--remote-debugging-pipe', '--user-data-dir=' + self.profile,
                                   '--hide-scrollbars', '--no-first-run', '--window-size=%d,%d' % (w, h), 'about:blank'],
                                  pass_fds=(3, 4), preexec_fn=child, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        os.close(r1); os.close(w2)
        self.wf = os.fdopen(w1, 'wb', buffering=0); self.rf = os.fdopen(r2, 'rb', buffering=0)
        self.n = 0; self.pending = {}; self.lock = threading.Lock(); self.sid = None
        threading.Thread(target=self._read, daemon=True).start()
        page = [t for t in self.call('Target.getTargets')['targetInfos'] if t['type'] == 'page'][0]
        self.sid = self.call('Target.attachToTarget', {'targetId': page['targetId'], 'flatten': True})['sessionId']

    def _read(self):
        buf = b''
        while True:
            chunk = self.rf.read(65536)
            if not chunk: break
            buf += chunk
            while b'\0' in buf:
                msg, buf = buf.split(b'\0', 1); m = json.loads(msg)
                if m.get('id') in self.pending: self.pending[m['id']].put(m)

    def call(self, method, params=None, timeout=60):
        with self.lock:
            self.n += 1; q = queue.Queue(); self.pending[self.n] = q
            m = {'id': self.n, 'method': method, 'params': params or {}}
            if self.sid: m['sessionId'] = self.sid
            self.wf.write(json.dumps(m).encode() + b'\0')
        r = q.get(timeout=timeout)
        if 'error' in r: raise RuntimeError(method + ': ' + json.dumps(r['error']))
        return r.get('result', {})

    def js(self, expr):
        r = self.call('Runtime.evaluate', {'expression': expr, 'awaitPromise': True, 'returnByValue': True})
        if 'exceptionDetails' in r: raise RuntimeError(json.dumps(r['exceptionDetails'])[:400])
        return r['result'].get('value')

    def close(self):
        self.sid = None
        try: self.call('Browser.close', timeout=5)
        except Exception: pass
        try: self.p.wait(timeout=10)
        except Exception: self.p.kill()
        shutil.rmtree(self.profile, ignore_errors=True)


def shoot(name, w, h, dpr):
    c = Chrome(w, h)
    try:
        c.call('Page.enable')
        c.call('Emulation.setDeviceMetricsOverride', {'width': w, 'height': h, 'deviceScaleFactor': dpr, 'mobile': False})
        c.call('Page.addScriptToEvaluateOnNewDocument', {'source': "try { sessionStorage.setItem('it-intro', '1'); } catch (e) {}"})   # no logo intro
        c.call('Page.navigate', {'url': URL})
        for _ in range(200):                       # until the live sculpture has taken over from the still
            if c.js("!!(document.querySelector('.hero-media.live') && document.querySelector('.hero-media').hero3d)"): break
            time.sleep(0.1)
        else:
            raise RuntimeError('the live sculpture did not start (no GPU? data saver?) at %dx%d' % (w, h))
        c.js("(function(){var s=document.createElement('style');s.textContent=%s;document.head.appendChild(s);"
             "document.querySelector('.hero-media').hero3d.still(0,0);})()" % json.dumps(HIDE))
        c.js("new Promise(function(r){requestAnimationFrame(function(){requestAnimationFrame(function(){setTimeout(r,300);});});})")
        info = c.js("(function(){var m=document.querySelector('.hero-media'),i=m.querySelector('.hero-base');"
                    "return {chosen:(i.currentSrc||'').split('/').pop(),canvas:[m.querySelector('.hero-canvas').width,m.querySelector('.hero-canvas').height]};})()")
        data = c.call('Page.captureScreenshot', {'format': 'webp', 'quality': QUALITY})['data']
        open(os.path.join(OUT, name), 'wb').write(base64.b64decode(data))
        print('%-26s %dx%d at %.4gx   page chose %s, canvas %dx%d' % (name, w, h, dpr, info['chosen'], *info['canvas']))
    finally:
        c.close()


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    for s in SHOTS: shoot(*s)
    print('written to', OUT)
