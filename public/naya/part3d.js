// Dashboard ka 3D madrasa: har hisse par apna lafz aur number, aur "sair" jo hisse baari baari kholti hai.
const AT = { gate: [0, 3.35, 3.2, 0, 1], dome: [0, 5.3, -2.75, .4, 0], left: [-4.05, 2.7, .1, -1, 0], right: [4.05, 2.7, .1, 1, 0], tower: [-5.05, 6.3, -3.35, -.5, 0] };
const SVG = 'http://www.w3.org/2000/svg';
// p: { part, tour, tags: [{k, t}], pick(k), next() }
export function part3d(host, p) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; let b = null, dead = false, timer = 0, was = null, tour = null;
  host.innerHTML = '<canvas aria-hidden="true"></canvas><svg aria-hidden="true"></svg>'; const svg = host.querySelector('svg'), T = {};
  for (const k in AT) {
    const g = document.createElement('button'), l = document.createElementNS(SVG, 'line'), c = document.createElementNS(SVG, 'circle'); g.type = 'button'; g.className = 'ny-tag'; g.style.opacity = 0; g.onclick = () => p.pick(k); c.setAttribute('r', 4);
    for (const x of [l, c]) x.style.opacity = 0; svg.append(l, c); host.append(g); T[k] = { g, l, c, w: 0 };
  }
  const onFrame = (at, v, part) => {
    const W = host.clientWidth, small = W < 560, put = [];
    for (const k in AT) {
      const a = AT[k], d = T[k], [x, y, ok] = at(a[0], a[1] + (k === 'dome' ? v.dome * 1.7 : 0), a[2]), on = ok && !!d.g.textContent && (part === 'all' || part === k); d.w = d.w || d.g.offsetWidth;
      let tx = x + a[3] * (small ? 34 : 78) - d.w / 2, ty = y - (small ? 56 : 82) + (a[4] ? (small ? 190 : 236) * (part === 'all' ? 1 : 0) : 0); ty = Math.min(host.clientHeight - 46, Math.max(8, ty)); const edge = W > 820 && ty < 225 ? Math.min(236, W * .24) + 28 : 12; tx = Math.min(W - d.w - edge, Math.max(edge, tx));
      // do lafz aik doosre par aayein to saath wali khali jagah: upar, neeche ya bazu
      const hit = (X, Y) => put.find(q => X < q[0] + q[2] + 8 && X + d.w + 8 > q[0] && Math.abs(q[1] - Y) < 42), q = on && hit(tx, ty);
      if (q) { const c = [[tx, q[1] - 42], [q[0] - d.w - 9, ty], [q[0] + q[2] + 9, ty], [tx, q[1] + 42]].find(([X, Y]) => X >= edge - 4 && X + d.w <= W - edge + 4 && Y >= 8 && !hit(X, Y)); if (c) [tx, ty] = c; }
      if (on) put.push([tx, ty, d.w]);
      if (d.seen && on && !calm) { tx = d.x += (tx - d.x) * .16; ty = d.y += (ty - d.y) * .16; } else { d.x = tx; d.y = ty; } d.seen = on;
      d.g.style.transform = `translate(${tx.toFixed(1)}px,${ty.toFixed(1)}px)`; d.g.style.opacity = on ? 1 : 0; d.g.style.pointerEvents = on ? '' : 'none'; d.g.tabIndex = on ? 0 : -1; d.l.style.opacity = d.c.style.opacity = on ? 1 : 0;
      d.l.setAttribute('x1', x); d.l.setAttribute('y1', y); d.l.setAttribute('x2', tx + d.w / 2); d.l.setAttribute('y2', ty < y ? ty + d.g.offsetHeight : ty); d.c.setAttribute('cx', x); d.c.setAttribute('cy', y);
    }
  };
  const sync = () => {
    for (const k in T) { const t = p.tags.find(x => x.k === k)?.t || '', d = T[k]; if (d.g.textContent !== t) { d.g.textContent = t; d.w = 0; } d.g.classList.toggle('on', p.part === k); }
    if (b && was !== p.part) b.go(p.part); b?.wake();
    if (was !== p.part || tour !== p.tour) { clearTimeout(timer); if (p.tour) timer = setTimeout(() => p.next(), 6000); }
    was = p.part; tour = p.tour;
  };
  // 3D na chal sake (purana phone ya graphics band) to isi madrase ki tasveer
  const plain = () => { host.classList.add('plain'); host.style.backgroundImage = `url(${new URL('madrasa.jpg', import.meta.url)})`; };
  sync(); was = null;
  import('./madrasa.js').then(m => { if (dead) return; b = m.board(host.querySelector('canvas'), { onFrame, calm }); sync(); host.classList.add('ready'); }).catch(plain);
  return { update(n) { p = n; sync(); }, stop() { dead = true; clearTimeout(timer); b?.stop(); } };
}
