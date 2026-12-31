#!/usr/bin/env python3
"""Whisper's encoder always works through 30 seconds, mostly of silence. This teaches it to work through only what was said, which is several times faster.
It changes one step: the table of positions is cut to the length of the sound before it is added.
  python3 tools/shorten_ears.py <original encoder_model_quantized.onnx> vendor/whisper/model/onnx/encoder_model_quantized.onnx"""
import struct, sys
def vi(b, i):
    r = s = 0
    while True:
        c = b[i]; i += 1; r |= (c & 127) << s; s += 7
        if c < 128: return r, i
def ev(n):
    o = b''
    while n > 127: o += bytes([n & 127 | 128]); n >>= 7
    return o + bytes([n])
def parts(b):                                   # (field, start of its tag, start of its value, end)
    i = 0
    while i < len(b):
        a = i; t, i = vi(b, i); f, w = t >> 3, t & 7; n = 0
        if w == 0: s = i; _, i = vi(b, i)
        else:
            if w == 2: n, i = vi(b, i)
            s = i; i += n if w == 2 else 4 if w == 5 else 8
        yield f, a, s, i
L = lambda f, v: ev(f << 3 | 2) + ev(len(v)) + v
def node(op, ins, out): return L(1, b''.join(L(1, x.encode()) for x in ins) + L(2, out.encode()) + L(3, ('ears_' + out).encode()) + L(4, op.encode()))
def const(name, v): return L(5, b'\x08\x01' + b'\x10\x07' + L(8, name.encode()) + L(9, struct.pack('<q', v)))
src = open(sys.argv[1], 'rb').read(); f, a, s, e = [p for p in parts(src) if p[0] == 7][0]; g = src[s:e]; out = b''; done = 0
for f, ga, gs, ge in parts(g):
    v = g[gs:ge]
    if f == 1:
        ins = [v[x:y].decode() for k, _, x, y in parts(v) if k == 1]
        if 'embed_positions.weight' in ins:
            other = [x for x in ins if x != 'embed_positions.weight'][0]; assert len(ins) == 2; done += 1
            out += node('Shape', [other], 'e_shape') + node('Slice', ['e_shape', 'e_one', 'e_two', 'e_zero'], 'e_len') + node('Slice', ['embed_positions.weight', 'e_zero', 'e_len', 'e_zero'], 'e_pos')
            out += L(1, b''.join(L(1, b'e_pos') if k == 1 and v[x:y] == b'embed_positions.weight' else v[t:y] for k, t, x, y in parts(v))); continue
    if f == 12: v = v.replace(b'\n\x03\x08\xdc\x0b', b'\n\x03\x12\x01n'); out += L(12, v); continue
    if f == 13: continue                        # notes about sizes that are no longer fixed
    out += g[ga:ge]
assert done == 1; out += const('e_zero', 0) + const('e_one', 1) + const('e_two', 2); open(sys.argv[2], 'wb').write(src[:a] + L(7, out) + src[e:]); print('done', len(src), '->', len(src[:a] + L(7, out) + src[e:]))
