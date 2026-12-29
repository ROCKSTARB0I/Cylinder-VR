// Test helper for a normal browser tab: await import('/src/_look.js') gives free cameras on hands and the gun.
import * as T from 'three';
window.T = T; window.W = ms => new Promise(r => setTimeout(r, ms)); window.V = (x, y, z) => new T.Vector3(x, y, z);
const r = cyl.renderer.render.bind(cyl.renderer); cyl.renderer.render = (s, c) => { if (window.cb) window.cb(); r(s, window.shotCam || c); };
window.look = (p, t, f = 30) => { const c = window.shotCam || new T.PerspectiveCamera(f, innerWidth / innerHeight, .01, 30); c.fov = f; c.updateProjectionMatrix(); c.position.copy(p); c.lookAt(t); c.updateMatrixWorld(); window.shotCam = c; };
window.near = (o, q, x, y, z, f = 30, dy = 0) => { window.cb = () => { const p = o(), W = q.group.quaternion; look(p.clone().add(V(x, y, z).applyQuaternion(W)), p.clone().add(V(0, dy, 0)), f); }; };
window.play = async (want, max = 300) => { for (let n = 0; n < max; n++) { const v = cyl.S.view; if (v && want(v)) return true; const p = v?.players[v.turn]; if (p?.id === 'me' && !v.moving) { if (v.phase === 'configure') cyl.send(v.loaded ? { a: 'close' } : { a: 'load', i: 0 }); else if (v.phase === 'spin' || v.phase === 'respin') cyl.send({ a: 'spin' }); else if (v.phase === 'turn') cyl.send({ a: 'pull' }); } await W(100); } return false; };
// snap('name') saves the next drawn frame through a small local receiver on port 9799
const r2 = cyl.renderer.render; let want = null; cyl.renderer.render = (s, c) => { r2(s, c); if (want && !cyl.renderer.getRenderTarget()) { const w = want; want = null; const o = cyl.renderer.domElement, k = document.createElement('canvas'), z = Math.min(1, 900 / o.width); k.width = o.width * z; k.height = o.height * z; k.getContext('2d').drawImage(o, 0, 0, k.width, k.height); fetch('http://127.0.0.1:9799/' + w.n, { method: 'POST', body: k.toDataURL('image/jpeg', .85) }).then(w.ok, w.ok); } };
window.snap = n => new Promise(ok => { want = { n, ok }; });
// sheet('name', [canvases]) saves several moments as one picture; grab() takes the next drawn frame
window.sheet = async (n, list, cols = 3) => { const k = document.createElement('canvas'), w = 600, h = 450; k.width = w * cols; k.height = h * Math.ceil(list.length / cols); const x = k.getContext('2d'); list.forEach((c, i) => x.drawImage(c, (i % cols) * w, Math.floor(i / cols) * h, w, h)); await fetch('http://127.0.0.1:9799/' + n, { method: 'POST', body: k.toDataURL('image/jpeg', .86) }); };
let gq = null; const r3 = cyl.renderer.render; cyl.renderer.render = (s, c) => { r3(s, c); if (gq && !cyl.renderer.getRenderTarget()) { const g = gq; gq = null; const k = document.createElement('canvas'); k.width = 600; k.height = 450; k.getContext('2d').drawImage(cyl.renderer.domElement, 0, 0, 600, 450); g(k); } };
window.grab = () => new Promise(r => gq = r);
window.solo = async () => { cyl.choose('ack'); cyl.choose('fitted'); await W(1500); cyl.choose('solo'); await W(3500); };
window.foul = async (id, at) => { const ok = cyl.game.act(id, { a: 'shoot', at }, performance.now()); cyl.push(); for (let i = 0; i < 60 && !cyl.S.foul; i++) await W(20); return ok; };
window.film = async (n, times) => { const L = [], log = []; for (const t of times) { while (cyl.S.foul && cyl.S.foul.t < t) await W(10); L.push(await grab()); log.push(cyl.S.foul?.t?.toFixed(2)); } await sheet(n, L); return log; };
