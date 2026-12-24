import { writeFileSync } from "node:fs";

const [bytes, out] = [Number(process.argv[2]), process.argv[3]];
const esc = (s) => s.replaceAll("&", "&amp;").replaceAll('"', "&quot;");

const start = `
const $ = (id) => document.getElementById(id);
const put = (k, v) => { (window.R ||= {})[k] = String(v); $('results').textContent = JSON.stringify(window.R, null, 1); };
const tried = (k, f) => { try { const v = f(); if (v && v.then) { v.then((x) => put(k, x), (e) => put(k, 'refused: ' + e.name + ': ' + String(e.message).slice(0, 110))); } else { put(k, v); } } catch (e) { put(k, 'refused: ' + e.name + ': ' + String(e.message).slice(0, 110)); } };
window.R = {};
put('script element', $('from-script').textContent);
put('origin', self.origin);
put('size', innerWidth + 'x' + innerHeight + ' at ' + devicePixelRatio);
put('browser', navigator.userAgent);
tried('localStorage', () => { localStorage.setItem('t', '1'); return 'works'; });
tried('indexedDB', () => new Promise((ok, no) => { const r = indexedDB.open('t'); r.onsuccess = () => ok('works'); r.onerror = () => no(r.error); }));
tried('cookie', () => { document.cookie = 't=1'; return document.cookie.includes('t=1') ? 'works' : 'not kept'; });
tried('fetch https', () => fetch('https://api.github.com/zen').then((r) => 'works ' + r.status));
tried('fetch this computer', () => fetch('http://127.0.0.1:4621/', { method: 'HEAD' }).then((r) => 'works ' + r.status));
tried('eval', () => { return (0, eval)('1+1') === 2 ? 'works' : 'odd'; });
tried('wasm', () => WebAssembly.instantiate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])).then(() => 'works'));
tried('worker from blob', () => new Promise((ok, no) => { const w = new Worker(window.URL.createObjectURL(new Blob(['postMessage(1)']))); w.onmessage = () => ok('works'); w.onerror = () => no(new Error('worker error')); setTimeout(() => no(new Error('no answer')), 3000); }));
tried('module from blob', () => import(window.URL.createObjectURL(new Blob(['export default 1'], { type: 'text/javascript' }))).then(() => 'works'));
tried('added script', () => { const s = document.createElement('script'); s.textContent = 'window.added = 1'; document.body.append(s); return window.added ? 'works' : 'did not run'; });
tried('font from data', () => new FontFace('x', 'url(data:font/woff2;base64,AAAA)').load().then(() => 'works', (e) => e.name + ' (NetworkError or SyntaxError both mean unusable here)'));
tried('sound', () => { const a = new AudioContext(); return a.resume().then(() => 'context ' + a.state); });
tried('pointer lock', () => { const c = $('stage'); return c.requestPointerLock ? 'offered, not tried' : 'missing'; });
tried('full screen', () => document.fullscreenEnabled ? 'allowed' : 'not allowed');
tried('new window', () => { const w = window.open('about:blank'); if (w) { w.close(); return 'works'; } return 'blocked'; });
const cv = $('stage'), gl = cv.getContext('webgl2') || cv.getContext('webgl');
put('webgl', gl ? gl.getParameter(gl.VERSION) : 'missing');
if (gl) {
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 a; uniform float t; varying vec2 v; void main(){ v=a; float c=cos(t),s=sin(t); gl_Position=vec4(mat2(c,-s,s,c)*a*0.8,0.,1.); }'));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, 'precision mediump float; varying vec2 v; void main(){ gl_FragColor=vec4(v*0.5+0.5,0.6,1.); }'));
  gl.linkProgram(p); gl.useProgram(p);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0.9, -0.8, -0.6, 0.8, -0.6]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(p, 'a'), 2, gl.FLOAT, false, 0, 0);
  const u = gl.getUniformLocation(p, 't'); window.tick = 0; const began = performance.now();
  const draw = () => { window.tick += 1; gl.clearColor(0.08, 0.09, 0.12, 1); gl.clear(gl.COLOR_BUFFER_BIT); gl.uniform1f(u, window.tick / 60); gl.drawArrays(gl.TRIANGLES, 0, 3); $('tick').textContent = window.tick; if (window.tick === 60) { const px = new Uint8Array(4); gl.readPixels(cv.width / 2, cv.height / 2, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); put('triangle', 'drawn, middle pixel ' + [...px]); put('pictures in a second', Math.round(60000 / (performance.now() - began))); } if (!window.held) requestAnimationFrame(draw); };
  window.draw = draw; draw();
}`;

const count = `const n = document.getElementById('count'); n.textContent = Number(n.textContent) + 1;`;
const point = `const b = this.getBoundingClientRect(); window.at = [Math.round((event.clientX - b.left) / b.width * 100), Math.round((event.clientY - b.top) / b.height * 100)]; window.held = true; document.getElementById('where').textContent = window.at.join(', ');`;
const write = `
const $ = (id) => document.getElementById(id);
const c = { format: 'comment', version: 1, id: 'triangle-trial-1', subject: 'triangle-trial', author: 'friend', intent: 'fix', text: $('words').value, at: { point: window.at || [50, 50] }, thing: 'triangle', moment: { format: 'moment', version: 1, subject: 'triangle-trial', tick: window.tick || 0, ticksPerSecond: 60, replay: 'exact', values: { count: Number($('count').textContent) } }, build: $('build').textContent, state: 'open' };
const area = $('comment'); area.value = '\\u0060\\u0060\\u0060json comment/1\\n' + JSON.stringify(c, null, 2) + '\\n\\u0060\\u0060\\u0060'; area.select();
let old = false; try { old = document.execCommand('copy'); } catch (e) {}
$('copied').textContent = 'old copy command: ' + old;
navigator.clipboard ? navigator.clipboard.writeText(area.value).then(() => { $('copied').textContent += '; clipboard: works'; }, (e) => { $('copied').textContent += '; clipboard: refused ' + e.name; }) : ($('copied').textContent += '; clipboard: missing');`;

const head = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>Triangle trial</title>
<style>body{font:16px/1.5 system-ui,sans-serif;margin:1.5rem;color:#1f2328;background:#fff;max-width:60rem}canvas{display:block;width:480px;height:270px;background:#ddd;cursor:crosshair}button,input,textarea{font:inherit;padding:.3rem .7rem;margin:.2rem 0}textarea,pre{width:100%;box-sizing:border-box;font:13px/1.4 ui-monospace,monospace}pre{background:#f6f8fa;padding:.8rem;white-space:pre-wrap}</style></head><body>
<h1>Triangle trial</h1>
<p>A harmless test page. It shows what a page inside a pull request may do. Build <span id="build">trial-1</span>.</p>
<p>Script element: <b id="from-script">did not run</b></p>
<p><button id="start" type="button" onclick="${esc(start)}">Start</button>
<button id="more" type="button" onclick="${esc(count)}">Count</button> Counter: <b id="count">0</b>. Tick: <b id="tick">0</b>. Point: <b id="where">none</b></p>
<canvas id="stage" width="480" height="270" onclick="${esc(point)}"></canvas>
<p>Click the picture to hold it and mark a point. Then write a comment.</p>
<p><input id="words" size="60" placeholder="What should change here?"> <button id="write" type="button" onclick="${esc(write)}">Make the comment and copy it</button> <span id="copied"></span></p>
<textarea id="comment" rows="12" aria-label="The comment as text"></textarea>
<h2>What this page may do</h2><pre id="results">Press Start.</pre>
<script>document.getElementById("from-script").textContent = "ran";</script>
`;
const tail = `</body></html>\n`;
const open = `<div hidden data-filler="`;
const close = `"></div>\n`;
let seed = 7;
const next = () => (seed = (seed * 1103515245 + 12345) % 2147483648);
const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const need = Math.max(0, bytes - Buffer.byteLength(head + tail + open + close));
let filler = "";
const parts = [];
for (let i = 0; i < need; i += 1) {
  filler += chars[(next() >> 12) & 63];
  if (filler.length === 4096) {
    parts.push(filler);
    filler = "";
  }
}
writeFileSync(out, head + open + parts.join("") + filler + close + tail);
