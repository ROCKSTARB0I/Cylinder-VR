// One floating screen for every menu, so the same buttons work with a mouse, a finger or a VR controller.
import * as THREE from 'three';
export class Panel {
  constructor(w = 1.12, h = .84, res = 1024) {
    this.c = Object.assign(document.createElement('canvas'), { width: res, height: Math.round(res * h / w) }); this.x = this.c.getContext('2d'); this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.anisotropy = 8;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, toneMapped: false, fog: false, depthTest: false })); this.mesh.renderOrder = 50; this.btn = []; this.hot = null; this.key = '';
  }
  // draw(ui) lists what is on screen; it only repaints when something changed
  show(key, draw) { const k = key + '|' + (this.hot ?? ''); if (k === this.key) return; this.key = k; const { x, c } = this; x.clearRect(0, 0, c.width, c.height); this.btn = []; draw(this); this.tex.needsUpdate = true; }
  bg(a = .9) { const { x, c } = this; x.fillStyle = `rgba(12,10,9,${a})`; x.fillRect(0, 0, c.width, c.height); x.strokeStyle = 'rgba(214,160,88,.4)'; x.lineWidth = 2; x.strokeRect(9, 9, c.width - 18, c.height - 18); }
  text(s, X, Y, { size = 28, color = '#e9dfce', align = 'left', bold = false, max = 0, lh = 1.35, serif = false } = {}) { const x = this.x; x.font = `${bold ? 700 : 400} ${size}px ${serif ? 'Georgia, "Times New Roman", serif' : 'system-ui, "Segoe UI", sans-serif'}`; x.fillStyle = color; x.textAlign = align; x.textBaseline = 'alphabetic'; if (!max) { x.fillText(s, X, Y); return Y; } let line = ''; for (const w of s.split(' ')) { if (line && x.measureText(line + ' ' + w).width > max) { x.fillText(line, X, Y); Y += size * lh; line = w; } else line = line ? line + ' ' + w : w; } x.fillText(line, X, Y); return Y; }
  button(id, label, X, Y, W, H, { on = true, main = false, sel = false, size = 28 } = {}) { const x = this.x, hot = this.hot === id && on; x.fillStyle = main ? (hot ? '#d8453a' : '#a5261d') : hot ? 'rgba(214,160,88,.34)' : sel ? 'rgba(214,160,88,.22)' : 'rgba(255,240,220,.07)'; if (!on) x.fillStyle = 'rgba(255,255,255,.03)'; x.fillRect(X, Y, W, H); x.strokeStyle = sel || hot ? '#d6a058' : 'rgba(255,235,210,.2)'; x.lineWidth = 2; x.strokeRect(X, Y, W, H); this.text(label, X + W / 2, Y + H / 2 + size * .36, { size, align: 'center', color: on ? '#fff4e2' : '#8b8378', bold: main }); if (on) this.btn.push({ id, X, Y, W, H }); }
  at(uv) { const X = uv.x * this.c.width, Y = (1 - uv.y) * this.c.height; return this.btn.find(b => X >= b.X && X <= b.X + b.W && Y >= b.Y && Y <= b.Y + b.H)?.id ?? null; }
}
