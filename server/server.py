#!/usr/bin/env python3
"""Cylinder VR room server: serves the game and runs private rooms over one WebSocket (/ws).

The host's game decides everything. This server makes sure of who is who: only the host can send game state,
players' actions go to the host alone, and a dropped player can come back to the same seat.

    python3 cylinder-vr/server/server.py 9760
"""
import base64, hashlib, json, os, secrets, socket, struct, sys, threading, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote, urlparse

ROOT = os.path.realpath(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 9760
MAX_PLAYERS, MAX_WATCHERS, MAX_ROOMS = 6, 12, 500
HOLD = float(os.environ.get('CYL_HOLD', 60))            # seconds a dropped player's seat is kept
CODE_CHARS = 'BCDFGHJKLMNPQRSTVWXZ23456789'
PUBLIC = ('index.html', 'manifest.webmanifest', 'style.css', 'icon', 'cover', 'src/', 'vendor/', 'assets/', 'launcher/')
GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'
lock, rooms = threading.RLock(), {}


class Conn:
    def __init__(self, sock):
        self.sock, self.wl, self.member = sock, threading.Lock(), None

    def send(self, obj):
        d = json.dumps(obj, separators=(',', ':')).encode(); n = len(d)
        h = bytes([0x81, n]) if n < 126 else bytes([0x81, 126]) + struct.pack('>H', n) if n < 65536 else bytes([0x81, 127]) + struct.pack('>Q', n)
        self.raw(h + d)

    def raw(self, b):
        try:
            with self.wl: self.sock.sendall(b)
        except OSError: pass


class Member:
    def __init__(self, conn, room, name, look, kind):
        self.id, self.token = secrets.token_hex(4), secrets.token_urlsafe(18)
        self.conn, self.room, self.name, self.look, self.kind = conn, room, name, look, kind
        self.ready, self.gone = False, 0

    def send(self, o):
        if self.conn: self.conn.send(o)

    def card(self):
        return {'id': self.id, 'name': self.name, 'look': self.look, 'kind': self.kind, 'ready': self.ready, 'here': bool(self.conn)}


class Room:
    def __init__(self, code):
        self.code, self.members, self.host, self.playing, self.state = code, {}, None, False, None

    def all(self, o, skip=None):
        for m in list(self.members.values()):
            if m is not skip: m.send(o)

    def roster(self):
        self.all({'t': 'roster', 'host': self.host, 'playing': self.playing, 'members': [m.card() for m in self.members.values()]})

    def pick_host(self):
        cur = self.members.get(self.host)
        if cur and cur.conn: return
        here = sorted((m for m in self.members.values() if m.conn), key=lambda m: m.kind != 'player')
        if here and here[0].id != self.host:
            self.host = here[0].id
            here[0].send({'t': 'host', 'state': self.state})      # the last public state, never hidden chambers


def clean(s): return ''.join(c for c in str(s or '') if c.isprintable()).strip()[:16] or 'Guest'
def look(v): return v if isinstance(v, int) and not isinstance(v, bool) and 0 <= v < 64 else 0


def joined(m):
    r = m.room
    m.send({'t': 'joined', 'id': m.id, 'token': m.token, 'code': r.code, 'kind': m.kind})
    r.pick_host(); r.roster()
    if r.state: m.send({'t': 'state', 's': r.state})


def remove(m):
    r = m.room
    r.members.pop(m.id, None)
    if m.conn: m.conn.member = None; m.conn = None
    if not r.members: rooms.pop(r.code, None); return
    r.pick_host(); r.roster()


def dropped(conn):
    m = conn.member
    if not m or m.conn is not conn: return
    m.conn, m.gone, m.ready = None, time.time(), False
    m.room.pick_host(); m.room.roster()


def reaper():
    while True:
        time.sleep(min(5, HOLD / 2))
        with lock:
            for r in list(rooms.values()):
                for m in list(r.members.values()):
                    if not m.conn and time.time() - m.gone > HOLD: remove(m)


def handle(c, msg):
    t, m = msg.get('t'), c.member
    if t == 'ping': c.send({'t': 'pong'}); return
    with lock:
        if t in ('create', 'join', 'resume'):
            code = str(msg.get('code', '')).upper().strip()
            r = rooms.get(code)
            if t == 'resume':
                old = next((x for x in r.members.values() if secrets.compare_digest(x.token.encode(), str(msg.get('token', '')).encode())), None) if r else None
                if not old: c.send({'t': 'error', 'code': 'expired', 'why': 'Your seat is gone. Join again with the room code.'}); return
                if m and m is not old: remove(m)
                if old.conn and old.conn is not c: old.conn.member = None
                old.conn, c.member = c, old
                joined(old); return
            if t == 'create':
                if len(rooms) >= MAX_ROOMS: c.send({'t': 'error', 'code': 'full', 'why': 'The server is full. Try again soon.'}); return
                while True:
                    code = ''.join(secrets.choice(CODE_CHARS) for _ in range(5))
                    if code not in rooms: break
            elif not r: c.send({'t': 'error', 'code': 'noroom', 'why': 'No room has that code.'}); return
            if m: remove(m)
            if t == 'create': r = rooms[code] = Room(code)
            elif rooms.get(code) is not r: c.send({'t': 'error', 'code': 'noroom', 'why': 'No room has that code.'}); return
            seats = sum(x.kind == 'player' for x in r.members.values())
            kind = 'player' if seats < MAX_PLAYERS and not r.playing and not msg.get('watch') else 'watcher'
            if kind == 'watcher' and len(r.members) - seats >= MAX_WATCHERS: c.send({'t': 'error', 'code': 'full', 'why': 'That room is full.'}); return
            m = Member(c, r, clean(msg.get('name')), look(msg.get('look')), kind)
            c.member = r.members[m.id] = m
            joined(m); return
        if not m: return
        r, host = m.room, m.room.host == m.id
        if t == 'leave': remove(m)
        elif t == 'ready' and not r.playing and m.kind == 'player': m.ready = bool(msg.get('on')); r.roster()
        elif t == 'look' and not r.playing: m.look = look(msg.get('look')); r.roster()
        elif t == 'state' and host:
            s = msg.get('s')
            if not isinstance(s, dict): return
            r.state, was = s, r.playing
            r.playing = s.get('phase') != 'over'
            r.all({'t': 'state', 's': s}, skip=m)
            if was != r.playing:
                for x in r.members.values(): x.ready = False
                r.roster()
        elif t == 'lobby' and host:
            r.state, r.playing = None, False
            for x in r.members.values():
                if x.kind == 'watcher' and sum(y.kind == 'player' for y in r.members.values()) < MAX_PLAYERS: x.kind = 'player'
            r.all({'t': 'lobby'}); r.roster()
        elif t == 'act':
            h = r.members.get(r.host)
            if h: h.send({'t': 'act', 'from': m.id, 'm': msg.get('m')})
        elif t == 'rtc':                                    # voice chat: helps two players' games connect directly
            to = r.members.get(str(msg.get('to')))
            if to and to is not m: to.send({'t': 'rtc', 'from': m.id, 'd': msg.get('d')})
        elif t == 'pose': r.all({'t': 'pose', 'from': m.id, 'p': msg.get('p')}, skip=m)      # head and hands


def recvn(s, n):
    b = bytearray()
    while len(b) < n:
        x = s.recv(n - len(b))
        if not x: raise ConnectionError
        b += x
    return bytes(b)


def recv(c):
    out = b''
    while True:
        a, b = recvn(c.sock, 2); op, n = a & 15, b & 127
        if n == 126: n = struct.unpack('>H', recvn(c.sock, 2))[0]
        elif n == 127: n = struct.unpack('>Q', recvn(c.sock, 8))[0]
        if not b & 128 or n + len(out) > 65536: raise ConnectionError
        k, d = recvn(c.sock, 4), recvn(c.sock, n)
        d = bytes(x ^ k[i & 3] for i, x in enumerate(d))
        if op == 8: raise ConnectionError
        if op == 9: c.raw(bytes([0x8A, len(d)]) + d); continue
        if op == 10: continue
        out += d
        if a & 128: return out.decode('utf-8', 'replace')


TYPES = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.wasm': 'application/wasm', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png',
         '.jpg': 'image/jpeg', '.webmanifest': 'application/manifest+json', '.bin': 'application/octet-stream', '.glb': 'model/gltf-binary', '.m4a': 'audio/mp4', '.svg': 'image/svg+xml'}


class H(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    def log_message(self, *a): pass

    def do_GET(self):
        path = unquote(urlparse(self.path).path)
        if path == '/ws' and self.headers.get('Upgrade', '').lower() == 'websocket': return self.ws()
        if path in ('/api/cylinder', '/api/shows'):         # /api/shows is the shape Server Control's player count reads
            with lock:
                ms = [m for r in rooms.values() for m in r.members.values() if m.conn]
                j = {'game': 'cylinder-vr', 'shows': len(rooms), 'crew': sum(m.kind == 'player' for m in ms), 'audience': sum(m.kind != 'player' for m in ms)}
            return self.reply(200, json.dumps(j).encode(), 'application/json')
        if path.startswith('/cylinder-vr/'): path = path[12:]
        rel = os.path.normpath(path.lstrip('/') or 'index.html')
        f = os.path.realpath(os.path.join(ROOT, rel))
        if not rel.startswith(PUBLIC) or not f.startswith(ROOT + os.sep) or not os.path.isfile(f): return self.reply(404, b'not found', 'text/plain')
        with open(f, 'rb') as fh: self.reply(200, fh.read(), TYPES.get(os.path.splitext(f)[1], 'application/octet-stream'))

    def reply(self, code, body, ctype):
        self.send_response(code)
        for k, v in (('Content-Type', ctype), ('Content-Length', str(len(body))), ('Cache-Control', 'no-cache'), ('Access-Control-Allow-Origin', '*')): self.send_header(k, v)
        self.end_headers(); self.wfile.write(body)

    def ws(self):
        self.send_response(101)
        self.send_header('Upgrade', 'websocket'); self.send_header('Connection', 'Upgrade')
        self.send_header('Sec-WebSocket-Accept', base64.b64encode(hashlib.sha1((self.headers.get('Sec-WebSocket-Key', '') + GUID).encode()).digest()).decode())
        self.end_headers(); self.wfile.flush()
        s = self.connection; s.setsockopt(socket.IPPROTO_TCP, socket.TCP_NODELAY, 1); s.settimeout(40)
        c = Conn(s); self.close_connection = True
        try:
            while True:
                try: msg = json.loads(recv(c))
                except ValueError: continue
                if isinstance(msg, dict): handle(c, msg)
        except (OSError, ConnectionError): pass
        finally:
            with lock: dropped(c)


if __name__ == '__main__':
    ThreadingHTTPServer.daemon_threads = True
    srv = ThreadingHTTPServer(('0.0.0.0', PORT), H)
    threading.Thread(target=reaper, daemon=True).start()
    print(f'Cylinder VR on http://localhost:{PORT}/', flush=True)
    srv.serve_forever()
