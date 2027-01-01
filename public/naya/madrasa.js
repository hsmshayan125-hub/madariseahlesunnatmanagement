// 3D madrasa for the dashboard. Every part is built here in code, and each part opens one job of the app.
import * as THREE from './three.js';
import { RoomEnvironment } from './room.js';

// colours come from the madrasa's own logo: red walls, cream domes, navy arches, gold
const C = { white: '#fbf7ee', shade: '#e6e9f1', wall: '#cf1f32', teal: '#14295c', deep: '#14295c', aqua: '#7fa6e0', coral: '#cf1f32', gold: '#f0b848', wood: '#a9683f', leaf: '#3f8f63' };
// what opens in each part, and where the camera goes: [az, el, dist, x, y, z]
export const PARTS = {
  all: { cam: [.62, .42, 27.5, 0, 1.75, 0], open: {} },
  gate: { cam: [.2, .2, 14, 0, 1.4, 2.4], open: { gate: 1 } },
  dome: { cam: [.34, .5, 16.5, 0, 2.7, -2.2], open: { dome: 1 } },
  left: { cam: [.86, .62, 15, -3.4, 1.1, 0], open: { left: 1 } },
  right: { cam: [-.86, .62, 15, 3.4, 1.1, 0], open: { right: 1 } },
  tower: { cam: [-.38, .12, 15, -3.2, 4.1, -2.6], open: { call: 1 } },
  apart: { cam: [.62, .4, 32, 0, 2.2, 0], open: { gate: 1, dome: 1, left: 1, right: 1, apart: 1 } }
};

function stars(a, b, line, n = 4) {
  const s = 256, c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d'), q = s / n;
  g.fillStyle = a; g.fillRect(0, 0, s, s);
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
    g.save(); g.translate(i * q, j * q);
    for (const r of [0, Math.PI / 4]) { g.save(); g.rotate(r); g.fillStyle = b; g.fillRect(-q * .3, -q * .3, q * .6, q * .6); g.restore(); }
    for (const r of [0, Math.PI / 4]) { g.save(); g.rotate(r); g.strokeStyle = line; g.lineWidth = q * .035; g.strokeRect(-q * .3, -q * .3, q * .6, q * .6); g.restore(); }
    g.fillStyle = a; g.beginPath(); g.arc(0, 0, q * .12, 0, 7); g.fill(); g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function arch(p, x, w, h, y = 0) { p.moveTo(x - w / 2, y); p.lineTo(x - w / 2, y + h * .58); p.quadraticCurveTo(x - w / 2, y + h * .84, x, y + h); p.quadraticCurveTo(x + w / 2, y + h * .84, x + w / 2, y + h * .58); p.lineTo(x + w / 2, y); p.lineTo(x - w / 2, y); return p; }

export function build() {
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .55, ...o });
  const M = { white: std(C.white), wall: std(C.wall, { roughness: .6 }), shade: std(C.shade), teal: std(C.teal, { roughness: .32 }), deep: std(C.deep, { roughness: .4 }), aqua: std(C.aqua, { roughness: .35 }), coral: std(C.coral, { roughness: .45 }), gold: std(C.gold, { metalness: .25, roughness: .35 }), wood: std(C.wood, { roughness: .7 }), leaf: std(C.leaf, { roughness: .9 }), water: std('#8fc3f2', { roughness: .08, metalness: .1 }), lamp: std('#fff3d6', { emissive: '#ffcf7a', emissiveIntensity: 0 }) };
  const domeT = stars('#fbefd6', '#f6e2b8', '#e3b860', 4); domeT.repeat.set(6, 2.2); M.dome = std('#ffffff', { map: domeT, roughness: .28 });
  const floorT = stars('#f4f6fb', '#dfe6f3', '#a9bbdc', 4); floorT.repeat.set(3, 3); M.floor = std('#ffffff', { map: floorT, roughness: .5 });
  const carpetT = stars('#2c4688', '#213a78', '#f0c978', 4); carpetT.repeat.set(1, 3); M.carpet = std('#ffffff', { map: carpetT, roughness: .95 });
  const root = new THREE.Group(), G = {}; for (const k of ['body', 'gateL', 'gateR', 'dome', 'left', 'right', 'ring', 'call']) { G[k] = new THREE.Group(); root.add(G[k]); }
  const add = (g, geo, m, x = 0, y = 0, z = 0, ry = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.y = ry; o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  const box = (g, w, h, d, m, x, y, z) => add(g, new THREE.BoxGeometry(w, h, d), m, x, y + h / 2, z);
  const wall = (g, n, bay, h, t, aw, ah, x, y, z, ry, m = M.wall, rim = M.teal) => {
    const W = n * bay, s = new THREE.Shape(); s.moveTo(-W / 2, 0); s.lineTo(W / 2, 0); s.lineTo(W / 2, h); s.lineTo(-W / 2, h); s.lineTo(-W / 2, 0);
    for (let i = 0; i < n; i++) s.holes.push(arch(new THREE.Path(), -W / 2 + bay * (i + .5), aw, ah, .002));
    const w = add(g, new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 14 }), m, x, y, z, ry);
    if (rim) for (let i = 0; i < n; i++) { const a = arch(new THREE.Shape(), -W / 2 + bay * (i + .5), aw + .12, ah + .1); a.holes.push(arch(new THREE.Path(), -W / 2 + bay * (i + .5), aw, ah, .002)); const r = new THREE.Mesh(new THREE.ExtrudeGeometry(a, { depth: .035, bevelEnabled: false, curveSegments: 14 }), rim); r.position.z = t; r.receiveShadow = true; w.add(r); }
    return w;
  };
  const crenel = (g, n, step, x, y, z, ry, m = M.white) => { const s = new THREE.Shape(); arch(s, 0, step * .62, step * .9); const geo = new THREE.ExtrudeGeometry(s, { depth: .07, bevelEnabled: false, curveSegments: 6 }), I = new THREE.InstancedMesh(geo, m, n), o = new THREE.Object3D(); for (let i = 0; i < n; i++) { o.position.set((i - (n - 1) / 2) * step, 0, 0); o.updateMatrix(); I.setMatrixAt(i, o.matrix); } I.position.set(x, y, z); I.rotation.y = ry; I.castShadow = true; g.add(I); };
  const onion = (r, h, m, seg = 64) => { const c = new THREE.SplineCurve([[.9, 0], [1, .16], [.97, .36], [.76, .6], [.4, .8], [.12, .93], [0, 1]].map((p) => new THREE.Vector2(p[0] * r, p[1] * h))); return new THREE.Mesh(new THREE.LatheGeometry(c.getPoints(40), seg), m); };
  const finial = (g, x, y, z, k = 1) => { add(g, new THREE.SphereGeometry(.09 * k, 20, 14), M.gold, x, y + .07 * k, z); add(g, new THREE.SphereGeometry(.055 * k, 16, 12), M.gold, x, y + .2 * k, z); add(g, new THREE.CylinderGeometry(.014 * k, .02 * k, .34 * k, 8), M.gold, x, y + .36 * k, z); const t = add(g, new THREE.TorusGeometry(.085 * k, .02 * k, 8, 24, 4.5), M.gold, x, y + .6 * k, z); t.rotation.z = -.68 + Math.PI / 2; };

  // base and courtyard
  const b = G.body; box(b, 11.8, .22, 9, M.shade, 0, -.34, .1); box(b, 11.2, .14, 8.4, M.white, 0, -.12, .1);
  const fl = add(b, new THREE.PlaneGeometry(5.5, 4.4), M.floor, 0, .03, .75); fl.rotation.x = -Math.PI / 2;
  for (let i = 0; i < 3; i++) box(b, 3 - i * .1, .12, .34, i % 2 ? M.white : M.shade, 0, -.34 + i * .12, 5.3 - i * .3);
  // fountain
  add(b, new THREE.CylinderGeometry(.78, .84, .2, 8), M.white, 0, .12, .75); add(b, new THREE.CylinderGeometry(.66, .66, .02, 8), M.water, 0, .225, .75); add(b, new THREE.CylinderGeometry(.06, .1, .42, 12), M.teal, 0, .4, .75); add(b, new THREE.CylinderGeometry(.3, .08, .1, 24), M.white, 0, .62, .75); add(b, new THREE.CylinderGeometry(.25, .25, .02, 24), M.water, 0, .67, .75);
  for (const [x, z] of [[-1.9, -.5], [1.9, -.5], [-1.9, 2], [1.9, 2]]) { box(b, .5, .22, .5, M.white, x, .02, z); add(b, new THREE.CylinderGeometry(.04, .05, .4, 8), M.wood, x, .42, z); const c = new THREE.SplineCurve([[0, 0], [.17, .04], [.25, .3], [.2, .8], [.09, 1.2], [0, 1.42]].map((p) => new THREE.Vector2(...p))); add(b, new THREE.LatheGeometry(c.getPoints(22), 20), M.leaf, x, .5, z); }
  // prayer hall with the big dome
  const HZ = -2.75; wall(b, 3, 1.8, 2.5, .26, 1.15, 1.95, 0, 0, HZ + 1.15, 0); box(b, 5.4, 2.5, .2, M.wall, 0, 0, HZ - 1.15); box(b, .2, 2.5, 2.3, M.wall, -2.6, 0, HZ); box(b, .2, 2.5, 2.3, M.wall, 2.6, 0, HZ);
  box(b, 5.1, 2.48, .02, M.white, 0, 0, HZ - 1.04); for (const q of [-2.49, 2.49]) box(b, .02, 2.48, 2.1, M.white, q, 0, HZ);
  const hc = add(b, new THREE.PlaneGeometry(5, 2.2), M.carpet, 0, .03, HZ); hc.rotation.x = -Math.PI / 2;
  const d = G.dome; box(d, 5.7, .18, 2.75, M.white, 0, 2.5, HZ + .02); box(d, 5.74, .07, 2.79, M.teal, 0, 2.66, HZ + .02); crenel(d, 19, .3, 0, 2.72, HZ + 1.3, 0); crenel(d, 9, .3, -2.82, 2.72, HZ + .02, Math.PI / 2); crenel(d, 9, .3, 2.76, 2.72, HZ + .02, Math.PI / 2);
  add(d, new THREE.CylinderGeometry(1.2, 1.28, .62, 48), M.white, 0, 3.02, HZ); add(d, new THREE.CylinderGeometry(1.25, 1.25, .07, 48), M.gold, 0, 3.35, HZ);
  for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, s = arch(new THREE.Shape(), 0, .2, .36), w = add(d, new THREE.ExtrudeGeometry(s, { depth: .03, bevelEnabled: false }), M.deep, Math.sin(a) * 1.215, 2.84, HZ + Math.cos(a) * 1.215, a); w.userData.win = 1; }
  const big = onion(1.34, 2.05, M.dome, 72); big.position.set(0, 3.38, HZ); big.castShadow = big.receiveShadow = true; d.add(big); finial(d, 0, 5.4, HZ, 1.25);
  for (const x of [-2.05, 2.05]) { add(d, new THREE.CylinderGeometry(.44, .48, .3, 28), M.white, x, 2.86, HZ); const s = onion(.5, .76, M.dome, 40); s.position.set(x, 3, HZ); s.castShadow = true; d.add(s); finial(d, x, 3.74, HZ, .6); }
  // thirty paras under the dome
  const segs = []; for (let i = 0; i < 30; i++) { const a = i / 30 * Math.PI * 2, m = std(i < 18 ? C.teal : i < 20 ? C.coral : '#d5dcea', { roughness: .35 }), o = add(G.ring, new THREE.BoxGeometry(.13, .16, .36), m, Math.sin(a) * .86, 0, Math.cos(a) * .86, a); segs.push(o); } G.ring.position.set(0, .15, HZ);
  // two wings round the courtyard
  for (const s of [-1, 1]) {
    const x = s * 4.05, g = s < 0 ? G.left : G.right; wall(b, 4, 1.42, 1.85, .2, .92, 1.48, x - s * 1.05, 0, .1, -s * Math.PI / 2); box(b, .18, 1.85, 5.7, M.wall, x + s * 1.1, 0, .1); box(b, 2.2, 1.85, .18, M.wall, x, 0, -2.68); box(b, 2.2, 1.85, .18, M.wall, x, 0, 2.88);
    for (let i = 0; i < 4; i++) { const w = add(b, new THREE.ExtrudeGeometry(arch(new THREE.Shape(), 0, .46, .95), { depth: .03, bevelEnabled: false }), M.teal, x + s * 1.19, .5, -1.95 + i * 1.4, s * Math.PI / 2); w.userData.win = 1; }
    box(b, .02, 1.84, 5.5, M.white, x + s, 0, .1); for (const q of [-2.58, 2.78]) box(b, 2, 1.84, .02, M.white, x, 0, q);
    const c = add(b, new THREE.PlaneGeometry(1.9, 5.4), M.carpet, x, .03, .1); c.rotation.x = -Math.PI / 2;
    box(g, 2.5, .15, 6, M.white, x, 1.85, .1); box(g, 2.54, .06, 6.04, M.teal, x, 1.98, .1); crenel(g, 19, .31, x - s * 1.22, 2.03, .1, Math.PI / 2); crenel(g, 19, .31, x + s * 1.2, 2.03, .1, Math.PI / 2); crenel(g, 7, .31, x, 2.03, 3.02, 0);
    for (const z of [-1.3, 1.5]) { add(g, new THREE.CylinderGeometry(.36, .4, .16, 24), M.white, x, 2.1, z); const o = onion(.4, .58, M.dome, 36); o.position.set(x, 2.17, z); o.castShadow = true; g.add(o); finial(g, x, 2.73, z, .45); }
  }
  // left: desks of the classes. right: registers and the cash desk
  for (let i = 0; i < 5; i++) for (let j = 0; j < 2; j++) { const x = -4.45 + j * .78, z = -1.9 + i * .98; box(b, .52, .05, .3, M.wood, x, .25, z); for (const q of [-.2, .2]) box(b, .04, .22, .26, M.wood, x + q, .03, z); box(b, .17, .03, .22, i * 2 + j < 7 ? M.teal : M.coral, x, .3, z); }
  box(b, 1.5, .07, .6, M.wood, 4.05, .5, -1.6); for (const q of [-.65, .65]) box(b, .08, .5, .5, M.wood, 4.05 + q, .03, -1.6);
  [C.teal, C.coral, C.aqua, C.deep].forEach((c, i) => { const o = box(b, .5, .1, .36, std(c), 3.7, .57 + i * .1, -1.6); o.rotation.y = (i % 2 ? .12 : -.08); });
  for (let k = 0; k < 4; k++) for (let i = 0; i < 3 + k * 2; i++) add(b, new THREE.CylinderGeometry(.1, .1, .045, 20), M.gold, 4.2 + k * .17 - .05, .6 + i * .05, -1.6 + (k % 2 ? .12 : -.1));
  for (let k = 0; k < 4; k++) { box(b, 1.3, .05, .34, M.wood, 4.3, .3 + k * .42, .2); for (let i = 0; i < 9; i++) if ((i + k) % 7) box(b, .1, .28 + (i * 7 + k) % 3 * .03, .26, [M.teal, M.coral, M.aqua, M.deep, M.gold][(i * 3 + k) % 5], 3.78 + i * .13, .35 + k * .42, .2); } box(b, 1.34, 1.75, .03, M.wood, 4.3, .03, .02);
  // gate
  wall(b, 2, .95, 1.5, .2, .6, 1.12, -2.02, 0, 2.8, 0); wall(b, 2, .95, 1.5, .2, .6, 1.12, 2.02, 0, 2.8, 0); for (const x of [-2.02, 2.02]) { box(b, 1.96, .06, .26, M.teal, x, 1.5, 2.9); crenel(b, 6, .31, x, 1.56, 2.87, 0); }
  wall(b, 1, 2.2, 3.05, .62, 1.3, 2.35, 0, 0, 2.6, 0, M.wall, M.gold); box(b, 2.36, .12, .8, M.white, 0, 3.05, 2.91); box(b, 2.4, .06, .84, M.teal, 0, 3.17, 2.91); crenel(b, 7, .31, 0, 3.23, 3.24, 0);
  for (const s of [-1, 1]) { add(b, new THREE.CylinderGeometry(.13, .15, 3.5, 16), M.wall, s * 1.16, 1.75, 3.1); const o = onion(.17, .3, M.white, 24); o.position.set(s * 1.16, 3.5, 3.1); o.castShadow = true; b.add(o); finial(b, s * 1.16, 3.78, 3.1, .32); }
  for (const s of [-1, 1]) { const g = s < 0 ? G.gateL : G.gateR; g.position.set(s * .64, 0, 2.95); const p = new THREE.Shape(); p.moveTo(0, 0); p.lineTo(0, 2.28 * .58); p.quadraticCurveTo(0, 2.28 * .84, -s * .63, 2.28); p.lineTo(-s * .63, 0); p.lineTo(0, 0); add(g, new THREE.ExtrudeGeometry(p, { depth: .07, bevelEnabled: false }), M.teal); for (let i = 0; i < 4; i++) box(g, .5, .04, .02, M.gold, -s * .31, .25 + i * .4, .08); add(g, new THREE.SphereGeometry(.045, 14, 10), M.gold, -s * .54, 1, .11); }
  // minarets
  for (const s of [-1, 1]) { const x = s * 5.05, z = -3.35; box(b, .95, 1.1, .95, M.wall, x, 0, z); box(b, 1, .07, 1, M.white, x, 1.1, z); add(b, new THREE.CylinderGeometry(.3, .37, 3.5, 24), M.wall, x, 2.9, z); for (const y of [2.1, 3.3]) add(b, new THREE.CylinderGeometry(.37 - (y - 1.1) * .018, .38 - (y - 1.1) * .018, .09, 24), M.white, x, y, z); add(b, new THREE.CylinderGeometry(.54, .3, .22, 24), M.white, x, 4.72, z); add(b, new THREE.CylinderGeometry(.56, .56, .06, 24), M.gold, x, 4.86, z); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; add(b, new THREE.CylinderGeometry(.03, .03, .62, 8), M.wall, x + Math.cos(a) * .27, 5.2, z + Math.sin(a) * .27); } add(b, new THREE.CylinderGeometry(.35, .33, .08, 24), M.white, x, 5.53, z); const o = onion(.36, .62, M.dome, 32); o.position.set(x, 5.57, z); o.castShadow = true; b.add(o); finial(b, x, 6.17, z, .55); }
  const waves = []; for (let i = 0; i < 4; i++) { const o = new THREE.Mesh(new THREE.TorusGeometry(1, .018, 8, 72), new THREE.MeshBasicMaterial({ color: C.coral, transparent: true, opacity: 0 })); o.rotation.x = Math.PI / 2; o.position.set(-5.05, 5.15, -3.35); G.call.add(o); waves.push(o); }
  return { root, G, M, segs, waves };
}

export function pose(m, v, t) {
  const { G } = m, a = v.apart; G.gateL.rotation.y = -v.gate * 1.75; G.gateR.rotation.y = v.gate * 1.75;
  G.dome.position.y = v.dome * 1.5 + a * 1.5; G.left.position.set(-v.left * .5 - a * .9, v.left * 1.7 + a * .5, 0); G.right.position.set(v.right * .5 + a * .9, v.right * 1.7 + a * .5, 0);
  G.ring.position.y = .15 + v.dome * 1.95; G.ring.rotation.y = t * .25; G.ring.scale.setScalar(.72 + v.dome * .5); m.segs.forEach((s, i) => { s.position.y = Math.sin(t * 1.6 + i * .42) * .04 * v.dome; });
  m.waves.forEach((w, i) => { const k = (t * .45 + i / 4) % 1; w.scale.setScalar(.4 + k * 2.6); w.material.opacity = v.call * (1 - k) * .9; });
}

export function light(scene, renderer, o = {}) {
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = o.env ?? .5;
  const key = new THREE.DirectionalLight(o.sun || '#fff4e2', o.key ?? 2.5); key.position.set(...(o.from || [-7, 12, 9])); key.castShadow = true; key.shadow.mapSize.setScalar(o.map || 2048); key.shadow.radius = 5; key.shadow.normalBias = .03; key.shadow.bias = -.0004; Object.assign(key.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 34 }); scene.add(key);
  const fill = new THREE.DirectionalLight('#cfe0ff', o.fill ?? .5); fill.position.set(8, 5, -6); scene.add(fill); return key;
}

// The live board. cb(part, project) is called on every drawn frame, so the page can place its labels.
export function board(canvas, { onFrame, onPart, calm } = {}) {
  const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  r.setClearColor(0, 0); r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 1.04; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, .1, 120), m = build(); light(scene, r, { map: innerWidth < 700 ? 1024 : 2048 }); scene.add(m.root);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ color: '#14295c', opacity: .14 })); sh.rotation.x = -Math.PI / 2; sh.position.y = -.35; sh.receiveShadow = true; scene.add(sh);
  const rings = new THREE.Group(); rings.position.y = -.34; scene.add(rings);
  [7.6, 8.7, 10.2, 11.9].forEach((q, i) => { const g = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 181 }, (_, k) => new THREE.Vector3(Math.cos(k / 90 * Math.PI) * q, 0, Math.sin(k / 90 * Math.PI) * q))), l = new THREE.Line(g, i % 2 ? new THREE.LineDashedMaterial({ color: '#8ea3cc', dashSize: .22, gapSize: .2, transparent: true, opacity: .8 }) : new THREE.LineBasicMaterial({ color: '#b4c3e0', transparent: true, opacity: .8 })); l.computeLineDistances(); l.userData.w = (i % 2 ? -1 : 1) * (.03 + i * .01); for (let k = 0; k < 3 + i; k++) { const a = k * 2.1 + i, n = new THREE.Mesh(new THREE.BoxGeometry(.13, .02, .13), new THREE.MeshBasicMaterial({ color: k % 3 ? C.teal : C.coral })); n.position.set(Math.cos(a) * q, 0, Math.sin(a) * q); l.add(n); } rings.add(l); });
  const v = { gate: 0, dome: 0, left: 0, right: 0, call: 0, apart: 0 }, now = PARTS.all.cam.slice(); let part = 'all', yaw = 0, pitch = 0, yv = 0, t = 0, last = 0, raf = 0, W = 0, H = 0, seen = true, dead = false, still = 0;
  if (!calm) { now[2] = 34; now[1] = .7; now[0] = 1.5; }
  const size = () => { const b = canvas.parentElement.getBoundingClientRect(); if (!b.width || (b.width === W && b.height === H)) return; W = b.width; H = b.height; r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); r.setSize(W, H, false); cam.aspect = W / H; };
  const P = new THREE.Vector3(), at = (x, y, z) => { P.set(x, y, z).project(cam); return [(P.x + 1) / 2 * W, (1 - P.y) / 2 * H, P.z < 1]; };
  const frame = (ms) => {
    raf = 0; if (dead) return; const dt = Math.min(.05, (ms - last) / 1000 || .016); last = ms; if (!calm) t += dt; size(); if (!W) return next();
    const p = PARTS[part], k = calm ? 1 : 1 - Math.exp(-dt * 2.6); for (const q in v) v[q] += ((p.open[q] || 0) - v[q]) * k; for (let i = 0; i < 6; i++) now[i] += (p.cam[i] - now[i]) * k;
    if (!drag) { yaw += yv; yv *= .94; if (part === 'apart' && !calm) yaw += dt * .25; else if (part !== 'all') { yaw *= 1 - k * .5; } else if (!calm) yaw += dt * .05; pitch *= 1 - k * .4; }
    pose(m, v, t); rings.children.forEach((l) => { l.rotation.y += dt * l.userData.w * (calm ? 0 : 1); });
    const far = Math.max(1, 1.28 / cam.aspect), a = now[0] + yaw, e = Math.min(1.35, Math.max(.05, now[1] + pitch)), d = now[2] * far; cam.position.set(now[3] + Math.sin(a) * Math.cos(e) * d, now[4] + Math.sin(e) * d, now[5] + Math.cos(a) * Math.cos(e) * d); cam.lookAt(now[3], now[4], now[5]); cam.updateProjectionMatrix();
    r.render(scene, cam); onFrame && onFrame(at, v, part); still++; next();
  };
  let drag = null, woke = performance.now(); const next = () => { if (!raf && !dead && seen && !document.hidden && !((calm || part === 'all' && !drag && performance.now() - woke > 20000) && still > 3)) raf = requestAnimationFrame(frame); }, wake = () => { still = 0; if (!raf) last = performance.now(); woke = performance.now(); next(); };
  const dn = (e) => { drag = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing'; }, mv = (e) => { if (!drag) return; const dx = e.clientX - drag[0], dy = e.clientY - drag[1]; yaw -= dx * .006; yv = -dx * .0022; pitch = Math.min(.8, Math.max(-.4, pitch + dy * .004)); drag = [e.clientX, e.clientY]; wake(); }, up = () => { drag = null; canvas.style.cursor = ''; };
  canvas.addEventListener('pointerenter', wake); canvas.addEventListener('pointerdown', dn); canvas.addEventListener('pointermove', mv); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  const io = new IntersectionObserver((l) => { seen = l[0].isIntersecting; if (seen) wake(); }); io.observe(canvas); const ro = new ResizeObserver(wake); ro.observe(canvas.parentElement); document.addEventListener('visibilitychange', wake); wake();
  return { wake, go(p) { if (!PARTS[p]) return; part = p; onPart && onPart(p); wake(); }, stop() { dead = true; cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); document.removeEventListener('visibilitychange', wake); r.dispose(); } };
}
