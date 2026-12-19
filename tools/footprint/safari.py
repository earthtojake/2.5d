#!/usr/bin/env python3
"""What Safari charges a page of the game, by category, as play goes on.

Opens the game in Safari through safaridriver, on an iPhone in the iOS
Simulator or in Safari on the Mac, and at the first frame and at set times
of play runs `footprint` (and at some of them `vmmap -summary`) on every
WebKit process: the page's own (WebContent), the GPU process and the
network process. A page driven this way reports nothing to the site
(navigator.webdriver), and ?crowd=off keeps it out of the city's rooms.

  python3 tools/footprint/safari.py --target simulator --arms 0,1 --out out/footprint

Needs macOS with Xcode, and `sudo safaridriver --enable` once.
"""
import argparse, json, os, re, subprocess, sys, time, urllib.request, urllib.error

ap = argparse.ArgumentParser()
ap.add_argument('--target', default='simulator', choices=['simulator', 'mac'])
ap.add_argument('--url', default='https://swingverse.app/')
ap.add_argument('--arms', default='0', help='comma list of ?arm= values; "-" for none')
ap.add_argument('--at', default='10,20,30,60', help='seconds of play to sample at')
ap.add_argument('--maps', default='0,30', help='of those (0 the first frame), where vmmap runs too')
ap.add_argument('--load', type=int, default=420, help='seconds to wait for the first frame')
ap.add_argument('--device', default='iPhone 16')
ap.add_argument('--port', type=int, default=4723)
ap.add_argument('--out', default='out/footprint')
A = ap.parse_args()
os.makedirs(A.out, exist_ok=True)
T0 = time.time()

def say(*a):
    print('[%6.1f]' % (time.time() - T0), *a, flush=True)

def run(cmd, timeout=120, quiet=False):
    try:
        p = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
        if p.returncode and not quiet:
            say('exit', p.returncode, ' '.join(cmd)[:120], (p.stderr or '')[:300])
        return p.stdout
    except Exception as e:
        say('failed', ' '.join(cmd)[:120], repr(e)[:200])
        return ''

# ---- The browser, through WebDriver ----
BASE = 'http://127.0.0.1:%d' % A.port
def wd(method, path, body=None, timeout=120):
    data = None if body is None else json.dumps(body).encode()
    req = urllib.request.Request(BASE + path, data=data, method=method, headers={'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return json.loads(r.read().decode() or '{}').get('value')
    except urllib.error.HTTPError as e:
        text = e.read().decode()[:600]
        raise RuntimeError('%s %s: %s' % (method, path, text))

def js(session, script, timeout=30):
    try:
        return wd('POST', '/session/%s/execute/sync' % session, {'script': script, 'args': []}, timeout)
    except Exception as e:
        return {'error': repr(e)[:300]}

# ---- The simulator ----
def simulator():
    listed = json.loads(run(['xcrun', 'simctl', 'list', 'devices', 'available', '-j']) or '{}').get('devices', {})
    found = []
    for runtime, devices in listed.items():
        m = re.search(r'iOS-(\d+)-(\d+)', runtime)
        if not m:
            continue
        for d in devices:
            if d.get('name', '').startswith('iPhone'):
                found.append(((int(m.group(1)), int(m.group(2))), d['name'] == A.device, d['name'], d['udid'], runtime))
    if not found:
        raise RuntimeError('no iPhone simulator')
    found.sort(key=lambda f: (f[1], f[0]), reverse=True)
    version, _, name, udid, runtime = found[0]
    say('simulator', name, runtime, udid)
    run(['xcrun', 'simctl', 'boot', udid], quiet=True)
    run(['xcrun', 'simctl', 'bootstatus', udid, '-b'], timeout=600)
    say('booted')
    return {'name': name, 'udid': udid, 'runtime': runtime}

# ---- The processes ----
WANTED = re.compile(r'com\.apple\.WebKit\.(WebContent|GPU|Networking)|MobileSafari|/Safari\.app/Contents/MacOS/Safari')
def processes(sim):
    out = []
    for line in run(['ps', '-axo', 'pid=,rss=,command=']).splitlines():
        parts = line.split(None, 2)
        if len(parts) < 3 or not WANTED.search(parts[2]):
            continue
        inside = 'CoreSimulator' in parts[2]
        if (A.target == 'simulator') != inside:
            continue
        kind = WANTED.search(parts[2]).group(1) or 'Safari'
        out.append({'pid': int(parts[0]), 'rss': int(parts[1]) // 1024, 'kind': kind})
    return out

SIZE = re.compile(r'Footprint:\s*([\d.]+)\s*(B|KB|MB|GB)')
UNIT = {'B': 1 / 1048576, 'KB': 1 / 1024, 'MB': 1, 'GB': 1024}
def mb(text):
    m = re.match(r'\s*([\d.]+)\s*(B|KB|MB|GB)', text)
    return float(m.group(1)) * UNIT[m.group(2)] if m else None

def footprint(pids):
    """`footprint` of each process: its total and its categories, dirty MB."""
    text = run(['sudo', 'footprint'] + [str(p) for p in pids], timeout=90)
    found, now = {}, None
    for line in text.splitlines():
        head = re.search(r'\[(\d+)\].*?Footprint:\s*([\d.]+\s*(?:B|KB|MB|GB))', line)
        if head:
            now = found[int(head.group(1))] = {'total': mb(head.group(2)), 'rows': []}
            continue
        row = re.match(r'\s*([\d.]+ (?:B|KB|MB|GB))\s+([\d.]+ (?:B|KB|MB|GB))\s+([\d.]+ (?:B|KB|MB|GB))\s+(\d+)\s+(.+?)\s*$', line)
        if row and now is not None:
            now['rows'].append({'dirty': mb(row.group(1)), 'clean': mb(row.group(2)), 'reclaimable': mb(row.group(3)),
                                'regions': int(row.group(4)), 'category': row.group(5)})
    return text, found

def sample(label, session, sim, tag, maps=False):
    t = time.time()
    procs = processes(sim)
    text, found = footprint([p['pid'] for p in procs])
    open(os.path.join(A.out, '%s.%s.footprint.txt' % (tag, label)), 'w').write(text)
    page = js(session, "const c=document.querySelector('canvas');return {canvas:c?[c.width,c.height]:null,now:Math.round(performance.now()),"
                       "hidden:document.hidden,ready:!!document.getElementById('dawn')?.classList.contains('ready')}", 15)
    for p in procs:
        p.update(found.get(p['pid'], {}))
    procs.sort(key=lambda p: -(p.get('total') or 0))
    record = {'label': label, 'took': round(time.time() - t, 1), 'page': page, 'processes': procs}
    say('---- %s  (%s)  page %s' % (label, tag, json.dumps(page)))
    for p in procs:
        if p.get('total') is None:
            say('  %-10s pid %-6d rss %5d MB  (no footprint)' % (p['kind'], p['pid'], p['rss']))
            continue
        say('  %-10s pid %-6d footprint %7.1f MB   rss %5d MB' % (p['kind'], p['pid'], p['total'], p['rss']))
        if p['total'] < 40:
            continue
        for r in sorted(p['rows'], key=lambda r: -(r['dirty'] or 0)):
            if (r['dirty'] or 0) >= 4 or (r['reclaimable'] or 0) >= 16:
                say('      %8.1f dirty %8.1f clean %8.1f reclaimable  %5d  %s' % (r['dirty'], r['clean'], r['reclaimable'], r['regions'], r['category']))
    if maps:
        for p in [p for p in procs if p['kind'] in ('WebContent', 'GPU') and (p.get('total') or 0) >= 40][:3]:
            text = run(['sudo', 'vmmap', '-summary', str(p['pid'])], timeout=120)
            open(os.path.join(A.out, '%s.%s.vmmap.%s.%d.txt' % (tag, label, p['kind'], p['pid'])), 'w').write(text)
            at = text.find('REGION TYPE')
            say('  vmmap -summary %s pid %d' % (p['kind'], p['pid']))
            for line in (text[at:] if at >= 0 else text[-3000:]).splitlines()[:70]:
                print('      ' + line, flush=True)
    return record

def shot(sim, name):
    path = os.path.join(A.out, name + '.png')
    if A.target == 'simulator':
        run(['xcrun', 'simctl', 'io', sim['udid'], 'screenshot', path], timeout=60, quiet=True)
    else:
        run(['screencapture', '-x', path], timeout=60, quiet=True)

def one(arm, sim):
    tag = '%s-arm%s' % (A.target, arm)
    caps = {'browserName': 'safari', 'pageLoadStrategy': 'none'}
    if A.target == 'simulator':
        caps.update({'platformName': 'iOS', 'safari:useSimulator': True, 'safari:deviceUDID': sim['udid']})
    session = None
    for attempt in range(3):
        try:
            made = wd('POST', '/session', {'capabilities': {'alwaysMatch': caps}}, 600)
            session = made['sessionId']
            break
        except Exception as e:
            say('no session yet:', repr(e)[:400])
            time.sleep(10)
    if not session:
        raise RuntimeError('no WebDriver session')
    result = {'arm': arm, 'target': A.target, 'samples': []}
    try:
        url = A.url + ('?crowd=off' if arm == '-' else '?arm=%s&crowd=off' % arm)
        say('open', url)
        before = time.time()
        wd('POST', '/session/%s/url' % session, {'url': url}, 120)
        ready = False
        while time.time() - before < A.load:
            state = js(session, "return {ready:!!document.getElementById('dawn')?.classList.contains('ready'),"
                                "said:(document.getElementById('dawn')?.innerText||'').slice(0,120)}", 20)
            if isinstance(state, dict) and state.get('ready'):
                ready = True
                break
            if int(time.time() - before) % 30 < 3:
                say('loading', json.dumps(state)[:200])
            time.sleep(2)
        result['load'] = round(time.time() - before, 1)
        result['ready'] = ready
        say('first frame' if ready else 'NOT READY', 'after', result['load'], 's')
        shot(sim, tag + '.frame')
        maps = set(int(v) for v in A.maps.split(',') if v != '')
        result['samples'].append(sample('frame', session, sim, tag, 0 in maps))
        # A tap, then forward held: the player runs, and the city comes in round them.
        size = js(session, 'return [innerWidth,innerHeight]')
        w, h = size if isinstance(size, list) else (390, 800)
        kind = 'touch' if A.target == 'simulator' else 'mouse'
        tap = {'type': 'pointer', 'id': 'finger', 'parameters': {'pointerType': kind}, 'actions': [
            {'type': 'pointerMove', 'duration': 0, 'x': int(w / 2), 'y': int(h / 2)}, {'type': 'pointerDown', 'button': 0},
            {'type': 'pause', 'duration': 90}, {'type': 'pointerUp', 'button': 0}]}
        for step in (tap, tap):
            try:
                wd('POST', '/session/%s/actions' % session, {'actions': [step]}, 30)
            except Exception as e:
                say('tap failed', repr(e)[:300])
            time.sleep(.8)
        try:
            wd('POST', '/session/%s/actions' % session, {'actions': [{'type': 'key', 'id': 'keys', 'actions': [{'type': 'keyDown', 'value': 'w'}]}]}, 30)
        except Exception as e:
            say('key failed', repr(e)[:300])
        began = time.time()
        say('play')
        for at in [int(v) for v in A.at.split(',')]:
            while time.time() - began < at:
                time.sleep(.2)
            result['samples'].append(sample('play%d' % at, session, sim, tag, at in maps))
            result['samples'][-1]['at'] = round(time.time() - began, 1)
            if at in (10, 30, 60) or at == int(A.at.split(',')[-1]):
                shot(sim, '%s.play%d' % (tag, at))
        result['device'] = js(session, "const c=document.createElement('canvas'),g=c.getContext('webgl2'),x=g&&g.getExtension('WEBGL_debug_renderer_info');"
                                       "return {ua:navigator.userAgent,coarse:matchMedia('(pointer:coarse)').matches,screen:[screen.width,screen.height],"
                                       "dpr:devicePixelRatio,memory:navigator.deviceMemory??null,cores:navigator.hardwareConcurrency,"
                                       "renderer:x?g.getParameter(x.UNMASKED_RENDERER_WEBGL):null,vendor:x?g.getParameter(x.UNMASKED_VENDOR_WEBGL):null,"
                                       "arm:(()=>{try{return localStorage.getItem('swing-arm')}catch{return null}})(),webdriver:navigator.webdriver,"
                                       "said:(document.body.innerText||'').slice(0,200)}")
        say('device', json.dumps(result['device']))
    finally:
        try:
            wd('DELETE', '/session/%s' % session, None, 60)
        except Exception as e:
            say('session not closed', repr(e)[:200])
    json.dump(result, open(os.path.join(A.out, tag + '.json'), 'w'), indent=1)
    return result

def table(results):
    print('\n==== The page\'s process (the largest WebContent) and the GPU process, MB ====', flush=True)
    for r in results:
        print('\n%s  ?arm=%s  first frame %s after %s s' % (r['target'], r['arm'], 'reached' if r.get('ready') else 'NOT reached', r.get('load')), flush=True)
        names = []
        for s in r['samples']:
            for p in s['processes']:
                if p['kind'] in ('WebContent', 'GPU') and (p.get('total') or 0) >= 40:
                    for row in p['rows']:
                        key = (p['kind'], row['category'])
                        if (row['dirty'] or 0) >= 8 and key not in names:
                            names.append(key)
        def pick(s, kind):
            ps = [p for p in s['processes'] if p['kind'] == kind and p.get('total') is not None]
            return ps[0] if ps else None
        print('%-44s' % 'when' + ''.join('%9s' % s['label'] for s in r['samples']), flush=True)
        print('%-44s' % 'canvas' + ''.join('%9s' % ('x'.join(str(v) for v in (s['page'] or {}).get('canvas') or []) if isinstance(s['page'], dict) else '?')[:9] for s in r['samples']))
        for kind in ('WebContent', 'GPU'):
            print('%-44s' % (kind + ' footprint') + ''.join('%9.0f' % (pick(s, kind) or {}).get('total', float('nan')) for s in r['samples']))
            for k, category in names:
                if k != kind:
                    continue
                cells = []
                for s in r['samples']:
                    p = pick(s, kind)
                    v = sum(row['dirty'] or 0 for row in (p or {}).get('rows', []) if row['category'] == category)
                    cells.append('%9.0f' % v)
                print('%-44s' % ('  ' + category[:40]) + ''.join(cells))
    sys.stdout.flush()

say(run(['sw_vers']).replace('\n', ' '), run(['sysctl', '-n', 'machdep.cpu.brand_string']).strip(), run(['sysctl', '-n', 'hw.memsize']).strip())
sim = simulator() if A.target == 'simulator' else None
log = open(os.path.join(A.out, 'safaridriver.log'), 'w')
driver = subprocess.Popen(['safaridriver', '-p', str(A.port)], stdout=log, stderr=log)
time.sleep(2)
results = []
try:
    for arm in A.arms.split(','):
        try:
            results.append(one(arm.strip(), sim))
        except Exception as e:
            say('arm', arm, 'failed:', repr(e)[:600])
finally:
    driver.terminate()
table(results)
json.dump(results, open(os.path.join(A.out, 'results-%s.json' % A.target), 'w'), indent=1)
sys.exit(0 if results and all(r.get('ready') for r in results) else 1)
