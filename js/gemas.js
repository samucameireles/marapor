/* Marapor · geometria das pedras e das joias (tudo gerado em código, sem arquivos 3D externos) */
(function () {
  'use strict';
  const M = (window.Marapor = window.Marapor || {});
  const PI = Math.PI, TAU = PI * 2;

  /* ---------- vetores e matrizes ---------- */
  const V = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
    dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    len: (a) => Math.hypot(a[0], a[1], a[2]),
    norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
    lerp: (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t],
  };

  const M4 = {
    id: () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1],
    mul: (a, b) => {
      const o = new Array(16);
      for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++)
        o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
      return o;
    },
    chain: (...ms) => ms.reduce((a, b) => M4.mul(a, b)),
    t: (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1],
    s: (x, y = x, z = x) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1],
    rx: (a) => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; },
    ry: (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; },
    rz: (a) => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; },
    /* base ortonormal: leva os eixos X,Y,Z para x,y,z */
    basis: (x, y, z, p = [0, 0, 0]) => [x[0], x[1], x[2], 0, y[0], y[1], y[2], 0, z[0], z[1], z[2], 0, p[0], p[1], p[2], 1],
    point: (m, p) => [
      m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12],
      m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13],
      m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]],
    dir: (m, p) => [
      m[0] * p[0] + m[4] * p[1] + m[8] * p[2],
      m[1] * p[0] + m[5] * p[1] + m[9] * p[2],
      m[2] * p[0] + m[6] * p[1] + m[10] * p[2]],
    perspective: (fovy, asp, n, f) => {
      const k = 1 / Math.tan(fovy / 2);
      return [k / asp, 0, 0, 0, 0, k, 0, 0, 0, 0, (f + n) / (n - f), -1, 0, 0, (2 * f * n) / (n - f), 0];
    },
  };

  /* ---------- contornos das lapidações (plano XZ, raio máximo 1) ---------- */
  function hull2d(pts) {
    const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = (list) => {
      const h = [];
      for (const q of list) { while (h.length > 1 && cr(h[h.length - 2], h[h.length - 1], q) <= 1e-9) h.pop(); h.push(q); }
      h.pop(); return h;
    };
    return half(p).concat(half(p.reverse()));
  }
  function sample(n, f, off = 0) { const a = []; for (let i = 0; i < n; i++) a.push(f(((i + off) / n) * TAU)); return a; }
  const OUTLINES = {
    redonda: () => sample(16, (t) => [Math.cos(t), Math.sin(t)]),
    mini: () => sample(8, (t) => [Math.cos(t), Math.sin(t)]),
    oval: () => sample(16, (t) => [Math.cos(t) * 0.76, Math.sin(t)]),
    almofada: () => sample(16, (t) => {
      const c = Math.cos(t), s = Math.sin(t), e = 0.62;
      return [Math.sign(c) * Math.pow(Math.abs(c), e) * 0.84, Math.sign(s) * Math.pow(Math.abs(s), e) * 0.84];
    }),
    /* gota: a ponta fica em +Z */
    gota: () => sample(18, (t) => [Math.sin(t) * Math.pow(Math.sin(t / 2), 0.7) * 0.72, Math.cos(t)]),
    esmeralda: () => [[0.46, -1], [0.7, -0.76], [0.7, 0.76], [0.46, 1], [-0.46, 1], [-0.7, 0.76], [-0.7, -0.76], [-0.46, -1]],
  };

  function outline(name) {
    let h = hull2d(OUTLINES[name]());
    return h; /* sentido anti-horário */
  }

  /* ---------- lapidação: devolve planos {n,d,g} ---------- */
  function cutPlanes(name) {
    const o = outline(name), N = o.length, G = 0.028, out = [];
    const rad = (a) => (a * PI) / 180;
    const edges = o.map((p, i) => {
      const q = o[(i + 1) % N];
      let mx = q[1] - p[1], mz = -(q[0] - p[0]);
      const l = Math.hypot(mx, mz); mx /= l; mz /= l;
      return { m: [mx, mz], r: mx * p[0] + mz * p[1], i };
    });
    const minR = Math.min(...edges.map((e) => e.r));
    const plane = (m, ang, rho, y, up, g) => {
      const s = Math.sin(ang), c = Math.cos(ang) * (up ? 1 : -1);
      const n = [m[0] * s, c, m[1] * s];
      out.push({ n, d: n[0] * m[0] * rho + n[1] * y + n[2] * m[1] * rho, g });
    };
    edges.forEach((e) => out.push({ n: [e.m[0], 0, e.m[1]], d: e.r, g: 'cinta' }));
    let topo;
    if (name === 'esmeralda') {
      const tiers = (angs, widths, up) => {
        let off = 0, y = up ? G : -G;
        angs.forEach((a, k) => {
          edges.forEach((e) => plane(e.m, rad(a), e.r - off * minR, y, up, up ? 'coroa' : 'pavilhao'));
          y += (up ? 1 : -1) * widths[k] * minR * Math.tan(rad(a)); off += widths[k];
        });
        return y;
      };
      topo = tiers([50, 37, 22], [0.13, 0.13, 0.12], true);
      tiers([57, 46, 36], [0.26, 0.3, 0.44], false);
    } else {
      edges.forEach((e) => {
        plane(e.m, rad(41), e.r, G, true, 'coroa');
        plane(e.m, rad(44.5), e.r, -G, false, 'pavilhao');
      });
      o.forEach((p, j) => {
        const a = edges[(j - 1 + N) % N].m, b = edges[j].m;
        const l = Math.hypot(a[0] + b[0], a[1] + b[1]);
        const m = [(a[0] + b[0]) / l, (a[1] + b[1]) / l];
        const r = m[0] * p[0] + m[1] * p[1];
        if (j % 2 === 0 || name === 'mini') {
          plane(m, rad(34), r * 0.992, G + 0.004, true, 'coroa');
          plane(m, rad(41.2), r * 0.995, -G - 0.003, false, 'pavilhao');
        } else {
          plane(m, rad(23), r * 0.76, G + 0.24 * r * Math.tan(rad(36.5)), true, 'coroa');
        }
      });
      topo = G + minR * 0.43 * Math.tan(rad(35));
    }
    out.push({ n: [0, 1, 0], d: topo, g: 'mesa' });
    return out;
  }

  /* ---------- poliedro convexo a partir dos planos ---------- */
  function faces(planes) {
    const res = [];
    for (let i = 0; i < planes.length; i++) {
      const { n, d } = planes[i];
      const ref = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
      const u = V.norm(V.cross(ref, n)), v = V.cross(n, u), c = V.mul(n, d), R = 8;
      let poly = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([a, b]) => V.add(c, V.add(V.mul(u, a * R), V.mul(v, b * R))));
      for (let j = 0; j < planes.length && poly.length; j++) {
        if (j === i) continue;
        const q = planes[j];
        const same = V.dot(q.n, n) > 0.99999 && Math.abs(q.d - d) < 1e-5;
        if (same) { if (j < i) poly = []; continue; }
        const next = [];
        for (let k = 0; k < poly.length; k++) {
          const a = poly[k], b = poly[(k + 1) % poly.length];
          const da = V.dot(q.n, a) - q.d, db = V.dot(q.n, b) - q.d;
          if (da <= 1e-7) next.push(a);
          if ((da < -1e-7 && db > 1e-7) || (da > 1e-7 && db < -1e-7)) next.push(V.lerp(a, b, da / (da - db)));
        }
        poly = next;
      }
      if (poly.length < 3) continue;
      let area = 0;
      for (let k = 1; k < poly.length - 1; k++) area += V.len(V.cross(V.sub(poly[k], poly[0]), V.sub(poly[k + 1], poly[0])));
      if (area > 2e-5) res.push({ i, poly });
    }
    return res;
  }

  /* malha (pos, normal, bruto) + planos que realmente formam faces */
  function solid(planes) {
    const f = faces(planes);
    const data = [], used = new Float32Array(f.length * 4), verts = [];
    f.forEach((face, k) => {
      const p = planes[face.i];
      used.set([p.n[0], p.n[1], p.n[2], p.d], k * 4);
      const poly = face.poly;
      /* garante a face virada para fora */
      const flip = V.dot(V.cross(V.sub(poly[1], poly[0]), V.sub(poly[2], poly[0])), p.n) < 0;
      for (let t = 1; t < poly.length - 1; t++) {
        const tri = flip ? [poly[0], poly[t + 1], poly[t]] : [poly[0], poly[t], poly[t + 1]];
        for (const q of tri) data.push(q[0], q[1], q[2], p.n[0], p.n[1], p.n[2], p.rough || 0);
      }
      for (const q of poly) verts.push(q);
    });
    return { data: new Float32Array(data), planes: used, count: f.length, verts };
  }

  /* ---------- cristal bruto de turmalina: prisma de seção triangular arredondada ---------- */
  function roughPlanes() {
    const out = [], rad = (a) => (a * PI) / 180;
    const side = (deg, d, tilt = 0) => {
      const a = rad(deg), t = rad(tilt);
      out.push({ n: [Math.cos(a) * Math.cos(t), Math.sin(t), Math.sin(a) * Math.cos(t)], d, rough: 1, g: 'bruto' });
    };
    [[2, .58, 1], [30, .73, -1], [58, .72, 1.5], [90, .76, 0], [118, .60, -1], [150, .71, 2], [179, .74, 0], [212, .76, -2], [238, .58, 1], [268, .74, 0], [301, .71, -1.5], [333, .75, 1]]
      .forEach(([a, d, t]) => side(a, d, t));
    const cap = (deg, inc, y, off = 0) => {
      const a = rad(deg), e = rad(inc);
      const n = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)];
      out.push({ n, d: n[1] * y + off, rough: 1, g: 'bruto' });
    };
    cap(40, 44, 1.74, .02); cap(165, 52, 1.7); cap(285, 38, 1.55, .03); cap(100, 70, 1.58); cap(225, 58, 1.66);
    cap(15, -58, -1.62, .06); cap(130, -40, -1.5, .12); cap(230, -66, -1.55, .02); cap(320, -35, -1.58, .15); cap(75, -78, -1.46); cap(185, -52, -1.5, .08);
    return out;
  }

  /* lapidação progressiva: os planos do corte avançam sobre o cristal */
  function makeLapidation(cutName) {
    const rough = roughPlanes();
    const roughSolid = solid(rough);
    const cut = cutPlanes(cutName);
    const cutSolid = solid(cut);
    let k = Infinity;
    for (const v of cutSolid.verts) for (const p of rough) {
      const s = V.dot(p.n, v); if (s > 1e-4) k = Math.min(k, p.d / s);
    }
    k *= 0.96;
    const order = { pavilhao: [0.02, 0.4], cinta: [0.2, 0.3], coroa: [0.46, 0.36], mesa: [0.8, 0.18] };
    const seen = {};
    const items = cut.map((p) => {
      let far = -Infinity;
      for (const v of roughSolid.verts) far = Math.max(far, V.dot(p.n, v));
      const idx = (seen[p.g] = (seen[p.g] || 0) + 1);
      const frac = ((idx * 0.618) % 1);
      const [a, len] = order[p.g];
      return { n: p.n, d: p.d * k, far: far + 0.01, from: a + frac * len * 0.55, dur: len * 0.55 };
    });
    return {
      scale: k,
      at(t) {
        if (t >= 0.999) return solid(items.map((p) => ({ n: p.n, d: p.d })));
        const list = rough.slice();
        for (const p of items) {
          let e = Math.min(1, Math.max(0, (t - p.from) / p.dur));
          if (e <= 0) continue;
          e = e * e * (3 - 2 * e);
          list.push({ n: p.n, d: p.far + (p.d - p.far) * e });
        }
        return solid(list);
      },
    };
  }

  /* ---------- malhas de metal ---------- */
  function Mesh() { this.v = []; }
  Mesh.prototype.tri = function (a, na, b, nb, c, nc) { this.v.push(...a, ...na, 0, ...b, ...nb, 0, ...c, ...nc, 0); };
  Mesh.prototype.grid = function (rows, cols, f) {
    const P = [];
    for (let i = 0; i <= rows; i++) { P.push([]); for (let j = 0; j <= cols; j++) P[i].push(f(i / rows, j / cols)); }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const a = P[i][j], b = P[i + 1][j], c = P[i + 1][j + 1], d = P[i][j + 1];
      this.tri(a[0], a[1], b[0], b[1], c[0], c[1]); this.tri(a[0], a[1], c[0], c[1], d[0], d[1]);
    }
    return this;
  };
  /* tubo ao longo de uma lista de pontos; raio(u) pode variar */
  Mesh.prototype.tube = function (pts, radius, radial = 10, closed = false) {
    const n = pts.length, T = [], Nn = [], B = [];
    for (let i = 0; i < n; i++) {
      const a = pts[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
      T.push(V.norm(V.sub(b, a)));
    }
    let up = Math.abs(T[0][2]) < 0.9 ? [0, 0, 1] : [1, 0, 0];
    for (let i = 0; i < n; i++) {
      let nn = V.sub(up, V.mul(T[i], V.dot(up, T[i])));
      nn = V.norm(nn); Nn.push(nn); B.push(V.cross(T[i], nn)); up = nn;
    }
    const rows = closed ? n : n - 1;
    const rf = typeof radius === 'function' ? radius : () => radius;
    this.grid(rows, radial, (u, v) => {
      const i = Math.round(u * rows) % n, a = v * TAU;
      const dir = V.add(V.mul(Nn[i], Math.cos(a)), V.mul(B[i], Math.sin(a)));
      return [V.add(pts[i], V.mul(dir, rf(closed ? u : i / (n - 1)))), dir];
    });
    return this;
  };
  Mesh.prototype.sphere = function (c, r, seg = 10) {
    return this.grid(seg, seg * 2, (u, v) => {
      const a = u * PI, b = -v * TAU, d = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)];
      return [V.add(c, V.mul(d, r)), d];
    });
  };
  /* aro de anel: círculo no plano XY com seção elíptica */
  Mesh.prototype.band = function (R, rRad, rAx, taper = 0, seg = 160) {
    return this.grid(seg, 24, (u, v) => {
      const a = u * TAU, b = v * TAU, out = [Math.cos(a), Math.sin(a), 0];
      const top = Math.max(0, Math.sin(a));
      const w = rAx * (1 - taper * top * top), h = rRad;
      const cb = Math.cos(b), sb = Math.sin(b);
      const p = V.add(V.mul(out, R + h * cb), [0, 0, w * sb]);
      const nn = V.norm(V.add(V.mul(out, cb / h), [0, 0, sb / w]));
      return [p, nn];
    });
  };
  Mesh.prototype.leaf = function (m, len, wid) {
    const P = (u, v) => {
      const w = wid * Math.pow(Math.sin(PI * Math.min(0.999, u * 0.96 + 0.02)), 0.85) * (1 - u * 0.25);
      const x = (v * 2 - 1) * w;
      const rib = -0.05 * Math.exp(-Math.pow((v * 2 - 1) * 7, 2));
      const veins = 0.008 * Math.sin(u * 38 - Math.abs(v * 2 - 1) * 14);
      const z = 0.22 * Math.pow(u, 2) * len + 0.55 * x * x / (wid + 0.001) + (rib + veins) * Math.sin(PI * u);
      return M4.point(m, [x, u * len, z]);
    };
    return this.grid(36, 22, (u, v) => {
      const e = 0.004, a = P(u, v);
      const du = V.sub(P(Math.min(1, u + e), v), P(Math.max(0, u - e), v));
      const dv = V.sub(P(u, Math.min(1, v + e)), P(u, Math.max(0, v - e)));
      let nn = V.norm(V.cross(dv, du));
      if (!isFinite(nn[0]) || V.len(nn) < 0.5) nn = [0, 0, 1];
      return [a, nn];
    });
  };
  Mesh.prototype.data = function () { return new Float32Array(this.v); };

  const curve = (ctrl, n = 40) => { /* Catmull-Rom */
    const out = [];
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * (ctrl.length - 1), k = Math.min(ctrl.length - 2, Math.floor(t)), f = t - k;
      const p0 = ctrl[Math.max(0, k - 1)], p1 = ctrl[k], p2 = ctrl[k + 1], p3 = ctrl[Math.min(ctrl.length - 1, k + 2)];
      out.push([0, 1, 2].map((c) => 0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * f + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * f * f + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * f * f * f)));
    }
    return out;
  };
  /* aro em volta de uma pedra, seguindo o contorno */
  function bezel(mesh, shape, m, r, thick) {
    const o = outline(shape), pts = [];
    for (let i = 0; i < o.length; i++) {
      const a = o[i], b = o[(i + 1) % o.length];
      for (let s = 0; s < 4; s++) pts.push(M4.point(m, [(a[0] + (b[0] - a[0]) * s / 4) * r, 0, (a[1] + (b[1] - a[1]) * s / 4) * r]));
    }
    mesh.tube(pts, thick, 10, true);
  }

  M.geo = { V, M4, outline, cutPlanes, solid, makeLapidation, Mesh, curve, bezel };
})();
