#!/usr/bin/env python3
"""Run before publishing. Gives every script a version in index.html, so a browser can never mix old and new files."""
import hashlib, json, os, re
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); os.chdir(root)
v = lambda p: hashlib.sha256(open(p, 'rb').read()).hexdigest()[:8]
m = {'three': './vendor/three.module.js'}
m.update({f'./src/{f}': f'./src/{f}?v={v("src/" + f)}' for f in sorted(os.listdir('src')) if f.endswith('.js') and f != 'main.js'})
s = open('index.html').read()
s = re.sub(r'<script type="importmap">.*?</script>', lambda _: '<script type="importmap">' + json.dumps({'imports': m}, separators=(',', ':')) + '</script>', s, flags=re.S)
s = re.sub(r'src="\./src/main\.js[^"]*"', f'src="./src/main.js?v={v("src/main.js")}"', s)
open('index.html', 'w').write(s); print('stamped', len(m), 'scripts')
