/* Marapor · materiais e peças de joalheria montadas a partir das pedras e dos metais */
(function () {
  'use strict';
  const M = window.Marapor;
  const { V, M4, outline, cutPlanes, solid, Mesh, curve, bezel } = M.geo;
  const PI = Math.PI, TAU = PI * 2;

  const pedra = (nome, tint, extra = {}) => Object.assign({ nome, tint, ior: 1.64, disp: 0.018, density: 0.6, gain: 1 }, extra);
  const PEDRAS = {
    verde: pedra('Turmalina verde', [0.06, 0.74, 0.38], { density: 0.74, gain: 1.08 }),
    rosa: pedra('Rubelita', [0.97, 0.15, 0.38], { density: 0.68 }),
    rosaclaro: pedra('Turmalina rosa', [0.99, 0.55, 0.68], { density: 0.55 }),
    paraiba: pedra('Turmalina Paraíba', [0.12, 0.86, 0.90], { density: 0.55, gain: 1.12 }),
    amarela: pedra('Turmalina amarela', [0.99, 0.74, 0.13]),
    roxa: pedra('Turmalina violeta', [0.62, 0.30, 0.92], { gain: 1.12 }),
    melancia: pedra('Turmalina melancia', [0.97, 0.26, 0.45], { tint2: [0.14, 0.80, 0.42], bi: 1 }),
    diamante: pedra('Diamante', [0.975, 0.99, 1.0], { ior: 2.42, disp: 0.055, density: 0.12, gain: 1.05 }),
    bruta: pedra('Turmalina bruta', [0.04, 0.55, 0.30], { tint2: [0.22, 0.88, 0.76], bi: 2, density: 0.66, gain: 1.12 }),
  };
  const METAIS = {
    ouro: { nome: 'Ouro amarelo', f0: [1.0, 0.72, 0.33], rough: 0.13 },
    rose: { nome: 'Ouro rosé', f0: [0.97, 0.63, 0.52], rough: 0.13 },
    platina: { nome: 'Platina', f0: [0.79, 0.81, 0.83], rough: 0.09 },
  };

  function Atelie(motor) {
    const formas = {};
    const forma = (n) => formas[n] || (formas[n] = motor.shape(solid(cutPlanes(n))));
    const g = (shape, mat, local) => ({ shape: forma(shape), mat, local });
    const metalPart = (mesh, metal, local = M4.id()) => ({ mesh: motor.mesh(mesh.data()), metal, local });
    /* base: tabela (Y local) apontada para y, eixo longo (Z local) para z */
    const orient = (p, y, z, s) => {
      y = V.norm(y); const x = V.norm(V.cross(y, z)); const zz = V.cross(x, y);
      return M4.mul(M4.basis(x, y, zz, p), M4.s(s));
    };

    function garras(mesh, shape, yc, s, n, base) {
      const o = outline(shape);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * TAU + PI / n;
        let r = 0;
        for (let i = 0; i < o.length; i++) { /* raio do contorno na direção a */
          const p = o[i], q = o[(i + 1) % o.length], dx = Math.cos(a), dz = Math.sin(a), ex = q[0] - p[0], ez = q[1] - p[1];
          const den = dx * ez - dz * ex; if (Math.abs(den) < 1e-6) continue;
          const t = (p[0] * ez - p[1] * ex) / den, u = (p[0] * dz - p[1] * dx) / den;
          if (t > 0 && u >= -1e-4 && u <= 1.0001) r = Math.max(r, t);
        }
        const x = Math.cos(a) * r * s, z = Math.sin(a) * r * s;
        const pts = curve([[x * 0.22, base, z * 0.22], [x * 0.72, yc - s * 0.62, z * 0.72], [x * 1.07, yc - s * 0.08, z * 1.07], [x * 1.03, yc + s * 0.1, z * 1.03], [x * 0.9, yc + s * 0.19, z * 0.9]], 36);
        mesh.tube(pts, (u) => 0.052 - u * 0.016, 10);
        mesh.sphere(pts[pts.length - 1], 0.045, 8);
      }
    }

    /* anel: pedra central, garras, galeria e diamantes nos ombros */
    function anel({ corte = 'oval', gema = PEDRAS.verde, metal = METAIS.ouro, lados = true, trio = false }) {
      const parts = [], m = new Mesh();
      m.band(1, 0.078, 0.15, 0.34);
      const s = corte === 'redonda' ? 0.5 : 0.56, yc = 1.07 + s * 0.8;
      parts.push(g(corte, gema, M4.mul(M4.t(0, yc, 0), M4.s(s))));
      garras(m, corte, yc, s, corte === 'redonda' ? 6 : 4, 1.02);
      bezel(m, corte, M4.t(0, yc - s * 0.5, 0), s * 0.6, 0.024);
      if (trio) for (const sd of [-1, 1]) {
        const a = PI / 2 + sd * 0.56, p = [Math.cos(a) * 1.33, Math.sin(a) * 1.33, 0], dir = [Math.cos(a), Math.sin(a), 0];
        parts.push(g('redonda', PEDRAS.diamante, orient(p, dir, [0, 0, 1], 0.27)));
        const bz = orient(V.mul(dir, 1.25), dir, [0, 0, 1], 1);
        bezel(m, 'redonda', bz, 0.19, 0.022);
        m.tube([V.mul(dir, 1.04), V.mul(dir, 1.2)], 0.07, 12);
      }
      if (lados) for (const sd of [-1, 1]) for (let i = trio ? 5 : 0; i < 8; i++) {
        const a = PI / 2 + sd * (0.43 + i * 0.112);
        const dir = [Math.cos(a), Math.sin(a), 0], k = 0.072 - i * 0.0032;
        parts.push(g('mini', PEDRAS.diamante, orient(V.mul(dir, 1.078 + k * 0.25), dir, [0, 0, 1], k)));
        for (const z of [-1, 1]) m.sphere([Math.cos(a + 0.055) * 1.08, Math.sin(a + 0.055) * 1.08, z * k * 0.95], 0.017, 6);
      }
      parts.push(metalPart(m, metal));
      return parts;
    }

    function elos(m, pts, R, r) { /* corrente */
      const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + V.len(V.sub(pts[i], pts[i - 1])));
      const total = L[L.length - 1], passo = R * 1.45;
      let i = 1;
      for (let k = 0, d = 0; d <= total; k++, d += passo) {
        while (i < L.length - 1 && L[i] < d) i++;
        const f = (d - L[i - 1]) / (L[i] - L[i - 1] || 1), c = V.lerp(pts[i - 1], pts[i], f);
        const t = V.norm(V.sub(pts[i], pts[i - 1]));
        let n = V.norm(V.cross(t, [0, 0, 1])); if (k % 2) n = V.norm(V.cross(t, n));
        const ring = []; for (let j = 0; j < 16; j++) { const a = (j / 16) * TAU; ring.push(V.add(c, V.add(V.mul(t, Math.cos(a) * R), V.mul(n, Math.sin(a) * R * 0.62)))); }
        m.tube(ring, r, 6, true);
      }
    }

    /* gota pendurada: ponta para cima, mesa para a câmera */
    function gota(parts, m, p, s, gema) {
      const tf = orient(p, [0, 0, 1], [0, 1, 0], s);
      parts.push(g('gota', gema, tf));
      bezel(m, 'gota', orient(p, [0, 0, 1], [0, 1, 0], 1), s * 1.035, Math.max(0.028, s * 0.05));
    }

    function colar({ gema = PEDRAS.verde, metal = METAIS.ouro } = {}) {
      const parts = [], m = new Mesh();
      gota(parts, m, [0, -0.55, 0], 0.82, gema);
      elos(m, curve([[-2.5, 2.35, -0.7], [-1.5, 1.55, -0.1], [-0.55, 0.9, 0.05], [0, 0.76, 0.1], [0.55, 0.9, 0.05], [1.5, 1.55, -0.1], [2.5, 2.35, -0.7]], 90), 0.062, 0.016);
      parts.push(g('redonda', PEDRAS.diamante, orient([0, 0.52, 0.1], [0, 0, 1], [0, 1, 0], 0.15)));
      bezel(m, 'redonda', orient([0, 0.52, 0.1], [0, 0, 1], [0, 1, 0], 1), 0.158, 0.024);
      m.tube([[0, 0.28, 0.06], [0, 0.38, 0.1]], 0.025, 8); m.tube([[0, 0.66, 0.1], [0, 0.77, 0.1]], 0.025, 8);
      parts.push(metalPart(m, metal));
      return parts;
    }

    function brincos({ gema = PEDRAS.roxa, metal = METAIS.platina } = {}) {
      const parts = [], m = new Mesh();
      for (const sd of [-1, 1]) {
        const x = sd * 0.9, dy = sd * 0.12;
        const topo = [x, 1.18 + dy, 0];
        parts.push(g('redonda', PEDRAS.diamante, orient(topo, [0, 0, 1], [0, 1, 0], 0.27)));
        bezel(m, 'redonda', orient(topo, [0, 0, 1], [0, 1, 0], 1), 0.283, 0.032);
        for (let i = 0; i < 3; i++) {
          const y = 0.78 + dy - i * 0.22;
          parts.push(g('mini', PEDRAS.diamante, orient([x, y, 0], [0, 0, 1], [0, 1, 0], 0.075)));
          bezel(m, 'mini', orient([x, y, 0], [0, 0, 1], [0, 1, 0], 1), 0.082, 0.015);
        }
        gota(parts, m, [x, -0.5 + dy, 0], 0.62, gema);
        m.tube([[x, 0.92 + dy, 0], [x, 0.1 + dy, 0]], 0.014, 6);
      }
      parts.push(metalPart(m, metal));
      return parts;
    }

    /* pétalas da flor: ponta da gota virada para o centro */
    const petala = (i) => {
      const a = (i / 6) * TAU;
      const dir = [Math.sin(a), 0, Math.cos(a)], lift = 0.2;
      const p = [dir[0] * 1.04, 0.02 + (i % 2) * 0.05, dir[2] * 1.04];
      return { p, y: V.norm([-dir[0] * lift, 1, -dir[2] * lift]), z: V.mul(dir, -1), s: 0.62 };
    };
    function folhagem(metal) {
      const m = new Mesh();
      const folha = (p, dir, up, len, wid) => {
        const y = V.norm(dir), x = V.norm(V.cross(y, up)), z = V.cross(x, y);
        m.leaf(M4.basis(x, y, z, p), len, wid);
      };
      folha([0.05, -0.34, 0.8], [0.95, -0.02, 0.62], [0, 1, 0.1], 2.0, 0.5);
      folha([-0.05, -0.38, 1.15], [-0.9, 0, 0.55], [0, 1, 0.1], 1.75, 0.44);
      folha([0, -0.42, -0.5], [-0.62, 0, -0.78], [0, 1, -0.1], 1.65, 0.34);
      const caule = curve([[0, -0.32, 0], [0.04, -0.4, 0.9], [-0.12, -0.46, 1.75], [0.12, -0.5, 2.45], [0.46, -0.48, 2.85]], 60);
      m.tube(caule, (u) => 0.085 * (1 - u * 0.75), 12);
      const gav = []; for (let i = 0; i <= 60; i++) { const t = i / 60, a = t * 8.5; gav.push([-0.1 - t * 0.75 - Math.sin(a) * 0.26 * (1 - t * 0.7), -0.42, 1.75 + t * 0.5 + (1 - Math.cos(a)) * 0.2 * (1 - t * 0.7)]); }
      m.tube(gav, (u) => 0.028 * (1 - u * 0.8), 8);
      return metalPart(m, metal);
    }
    function miolo(metal) {
      const parts = [], m = new Mesh();
      parts.push(g('redonda', PEDRAS.diamante, M4.mul(M4.t(0, 0.3, 0), M4.s(0.4))));
      bezel(m, 'redonda', M4.t(0, 0.28, 0), 0.42, 0.045);
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU, p = [Math.sin(a) * 0.55, 0.2, Math.cos(a) * 0.55];
        parts.push(g('mini', PEDRAS.diamante, orient(p, [Math.sin(a) * 0.4, 1, Math.cos(a) * 0.4], [0, 0, 1], 0.095)));
        m.sphere([Math.sin(a + PI / 12) * 0.6, 0.17, Math.cos(a + PI / 12) * 0.6], 0.035, 7);
      }
      m.tube([[0, -0.3, 0], [0, 0.0, 0]], 0.28, 20);
      parts.push(metalPart(m, metal));
      return parts;
    }
    function aroPetala(metal) {
      const m = new Mesh(); bezel(m, 'gota', M4.t(0, -0.01, 0), 1.035, 0.05);
      return metalPart(m, metal);
    }
    function broche({ metal = METAIS.rose } = {}) {
      const parts = [folhagem(metal), ...miolo(metal)], aro = aroPetala(metal);
      for (let i = 0; i < 6; i++) {
        const q = petala(i), tf = orient(q.p, q.y, q.z, q.s);
        parts.push(g('gota', i % 2 ? PEDRAS.rosaclaro : PEDRAS.rosa, tf));
        parts.push({ mesh: aro.mesh, metal, local: tf });
      }
      return parts;
    }

    function pulseira({ metal = METAIS.ouro } = {}) {
      const parts = [], m = new Mesh(), N = 18, R = 2.0;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * TAU, dir = [Math.sin(a), 0, Math.cos(a)], p = V.mul(dir, R);
        const big = i % 2 === 0, s = big ? 0.3 : 0.15;
        parts.push(g(big ? 'esmeralda' : 'redonda', big ? PEDRAS.verde : PEDRAS.diamante, orient(p, dir, big ? [Math.cos(a), 0, -Math.sin(a)] : [0, 1, 0], s)));
        bezel(m, big ? 'esmeralda' : 'redonda', orient(V.mul(dir, R - 0.015), dir, big ? [Math.cos(a), 0, -Math.sin(a)] : [0, 1, 0], 1), s * 1.05, 0.028);
      }
      for (const y of [-0.1, 0.1]) { const ring = []; for (let i = 0; i < 120; i++) { const a = (i / 120) * TAU; ring.push([Math.sin(a) * (R - 0.14), y, Math.cos(a) * (R - 0.14)]); } m.tube(ring, 0.032, 8, true); }
      parts.push(metalPart(m, metal));
      return parts;
    }

    return { forma, g, orient, anel, colar, brincos, broche, pulseira, petala, folhagem, miolo, aroPetala };
  }

  /* peças da loja (preços e nomes são fictícios, criados para o trabalho acadêmico) */
  const PECAS = [
    { id: 'ipe', nome: 'Anel Ipê', desc: 'Turmalina amarela oval, ouro e diamantes', preco: 14800, tom: '#14180c' },
    { id: 'vitoria', nome: 'Colar Vitória-Régia', desc: 'Gota de turmalina verde em ouro amarelo', preco: 22400, tom: '#0a1c14' },
    { id: 'quaresmeira', nome: 'Brincos Quaresmeira', desc: 'Gotas violeta, platina e diamantes', preco: 18900, tom: '#171022' },
    { id: 'orquidea', nome: 'Broche Orquídea', desc: 'Pétalas de turmalina rosa em ouro rosé', preco: 36500, tom: '#210f16' },
    { id: 'aguape', nome: 'Anel Aguapé', desc: 'Turmalina Paraíba, lapidação esmeralda', preco: 48000, tom: '#081c20' },
    { id: 'mata', nome: 'Pulseira Mata Atlântica', desc: 'Turmalinas verdes e diamantes alternados', preco: 29700, tom: '#0e1a12' },
  ];

  /* montagem e ângulo de cada peça para as imagens da loja */
  function pecaPronta(at, id) {
    const R = (x, y, z, s, dy = 0) => M4.chain(M4.t(0, dy, 0), M4.rx(x), M4.ry(y), M4.rz(z), M4.s(s));
    switch (id) {
      case 'ipe': return { parts: at.anel({ corte: 'oval', gema: PEDRAS.amarela }), m: M4.mul(R(0.52, -0.7, 0, 1.18), M4.t(0, -0.36, 0)) };
      case 'vitoria': return { parts: at.colar({}), m: R(0.06, -0.22, 0, 0.9, -0.22) };
      case 'quaresmeira': return { parts: at.brincos({}), m: R(0.05, -0.25, 0, 1.02, -0.14) };
      case 'orquidea': return { parts: at.broche({}), m: M4.chain(M4.t(0.05, 0.34, 0), M4.rz(0.42), M4.rx(1.22), M4.s(0.72)) };
      case 'aguape': return { parts: at.anel({ corte: 'esmeralda', gema: PEDRAS.paraiba, metal: METAIS.platina }), m: M4.mul(R(0.58, 0.62, 0.05, 1.18), M4.t(0, -0.36, 0)) };
      default: return { parts: at.pulseira({}), m: R(0.52, 0.18, -0.12, 0.9) };
    }
  }

  M.PEDRAS = PEDRAS; M.METAIS = METAIS; M.PECAS = PECAS; M.Atelie = Atelie; M.pecaPronta = pecaPronta;
})();
