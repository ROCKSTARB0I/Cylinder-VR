#!/usr/bin/env python3
"""Puts the game's own icon and name into the .exe, on a Mac.  brand_exe.py file.exe icon.png "Title" version
Nothing in the file moves: the new pictures go into the space the old ones used, so the rest of the program is untouched."""
import os, struct, subprocess, sys, tempfile, zlib
exe, icon, title, ver = sys.argv[1:5]
b = bytearray(open(exe, 'rb').read()); size0 = len(b)
u = lambda f, o: struct.unpack_from('<' + f, b, o)
pe = u('I', 60)[0]; opt = pe + 24; secs = opt + u('H', pe + 20)[0]; root = u('I', opt + 112 + 16)[0]
for i in range(u('H', pe + 6)[0]):
    vs, va, rs, rp = u('IIII', secs + 40 * i + 8)
    if va == root: break
else: sys.exit('no resources in this .exe')
at = lambda rva: rva - va + rp
leaf = {}
def walk(o, path):
    n = sum(u('HH', rp + o + 12))
    for k in range(n):
        i, x = u('II', rp + o + 16 + 8 * k)
        if x >> 31: walk(x & 0x7fffffff, path + (i,))
        else: leaf[path] = rp + x                       # where the data entry (address, size) sits
walk(0, ())

def chunks(p):
    o = 8
    while o < len(p):
        n = struct.unpack_from('>I', p, o)[0]; yield p[o+4:o+8], p[o+8:o+8+n]; o += 12 + n
def pixels(p):
    c = list(chunks(p)); w, h, bits, kind = struct.unpack('>IIBB', c[0][1][:10]); assert bits == 8 and kind in (2, 6), 'unexpected PNG'
    n = 3 if kind == 2 else 4; raw = zlib.decompress(b''.join(d for t, d in c if t == b'IDAT')); rows, prev = [], bytearray(w * n)
    for y in range(h):
        f, r = raw[y * (w * n + 1)], bytearray(raw[y * (w * n + 1) + 1:(y + 1) * (w * n + 1)])
        for x in range(w * n):
            a, up, ul = r[x-n] if x >= n else 0, prev[x], prev[x-n] if x >= n else 0
            if f == 1: r[x] = r[x] + a & 255
            elif f == 2: r[x] = r[x] + up & 255
            elif f == 3: r[x] = r[x] + (a + up >> 1) & 255
            elif f == 4: q = a + up - ul; r[x] = r[x] + min((abs(q-a), 0, a), (abs(q-up), 1, up), (abs(q-ul), 2, ul))[2] & 255
        rows.append(r); prev = r
    return w, [bytearray(v for x in range(w) for v in (r[x*n], r[x*n+1], r[x*n+2], r[x*n+3] if n == 4 else 255)) for r in rows]
def png(w, rows, drop):                                 # drop = low colour bits rounded away, to save room
    m = (1 << drop) - 1; out, prev = bytearray(), bytearray(w * 4)
    for r in rows:
        r = bytearray(v if i % 4 == 3 or not drop else min(255, ((v + (m >> 1)) & ~m & 255) if v + (m >> 1) < 256 else 255) for i, v in enumerate(r))
        best = None
        for f in (0, 1, 2, 4):
            e = bytearray()
            for x, v in enumerate(r):
                a, up, ul = r[x-4] if x > 3 else 0, prev[x], prev[x-4] if x > 3 else 0
                if f == 1: v -= a
                elif f == 2: v -= up
                elif f == 4: q = a + up - ul; v -= min((abs(q-a), 0, a), (abs(q-up), 1, up), (abs(q-ul), 2, ul))[2]
                e.append(v & 255)
            s = sum(min(v, 256 - v) for v in e)
            if best is None or s < best[0]: best = (s, f, e)
        out.append(best[1]); out += best[2]; prev = r
    ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    return b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, w, 8, 6, 0, 0, 0)) + ch(b'IDAT', zlib.compress(bytes(out), 9)) + ch(b'IEND', b'')

# the pictures: same sizes the .exe already lists
grp = next(o for p, o in leaf.items() if p[0] == 14); g = at(u('I', grp)[0]); count = u('H', g + 4)[0]
want = [(u('B', g + 6 + 14 * i)[0] or 256, u('H', g + 6 + 14 * i + 12)[0], g + 6 + 14 * i) for i in range(count)]
slots = sorted(u('II', o) for p, o in leaf.items() if p[0] == 3); lo, hi = slots[0][0], slots[-1][0] + slots[-1][1]
assert not any(lo <= u('I', o)[0] < hi for p, o in leaf.items() if p[0] != 3), 'something else lives between the icons'
with tempfile.TemporaryDirectory() as t:
    pics = {}
    for s, _, _ in want:
        f = f'{t}/{s}.png'; subprocess.run(['sips', '-s', 'format', 'png', '-z', str(s), str(s), icon, '--out', f], check=True, stdout=subprocess.DEVNULL); pics[s] = pixels(open(f, 'rb').read())
for drop in range(5):
    data = {s: png(w, rows, drop if s > 64 else 0) for s, (w, rows) in pics.items()}
    if sum(len(d) + 8 for d in data.values()) <= hi - lo: break
else: sys.exit('the icon does not fit')
b[at(lo):at(hi)] = bytes(hi - lo); p = lo
for s, rid, e in want:
    d = data[s]; p = (p + 7) & ~7; b[at(p):at(p) + len(d)] = d; o = next(o for k, o in leaf.items() if k[:2] == (3, rid)); struct.pack_into('<II', b, o, p, len(d)); struct.pack_into('<I', b, e + 8, len(d)); p += len(d)

# the name Windows shows in file details and Task Manager
def block(key, val=b'', kids=(), text=False):
    r = bytearray(6) + (key + '\0').encode('utf-16le'); r += bytes(-len(r) % 4) + val; n = len(val) // 2 if text else len(val)
    for k in kids: r += bytes(-len(r) % 4) + k
    struct.pack_into('<HHH', r, 0, len(r), n, int(text)); return bytes(r)
v = ([int(x) for x in ver.split('.')] + [0] * 4)[:4]; hl = ((v[0] << 16) + v[1], (v[2] << 16) + v[3]); st = lambda k, s: block(k, (s + '\0').encode('utf-16le'), text=True)
info = block('VS_VERSION_INFO', struct.pack('<13I', 0xfeef04bd, 0x10000, *hl, *hl, 0x3f, 0, 0x40004, 1, 0, 0, 0), [block('StringFileInfo', kids=[block('040904b0', kids=[st('CompanyName', 'Ruff Dogs Studios'), st('FileDescription', title), st('FileVersion', ver), st('ProductName', title), st('ProductVersion', ver)], text=True)], text=True), block('VarFileInfo', kids=[block('Translation', struct.pack('<HH', 0x409, 0x4b0))], text=True)])
o = next(o for q, o in leaf.items() if q[0] == 16); r, n = u('II', o); assert len(info) <= n, 'name too long'
b[at(r):at(r) + n] = info + bytes(n - len(info)); struct.pack_into('<I', b, o + 4, len(info))
assert len(b) == size0; open(exe, 'wb').write(b)
print(f'icon: {count} sizes, {sum(map(len, data.values())) / 1024:.0f} KB')
