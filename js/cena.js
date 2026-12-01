/* Marapor · a cena que acompanha a rolagem: uma pedra nasce bruta, é lapidada, vira flor e joia */
(function () {
  'use strict';
  const M = window.Marapor;
  const { V, M4 } = M.geo;
  const PI = Math.PI, TAU = PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const suave = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };

  /* ---------- quatérnios (para as pedras girarem até o lugar na flor) ---------- */
  const qEixo = (x, y, z, a) => { const l = Math.hypot(x, y, z), s = Math.sin(a / 2) / l; return [x * s, y * s, z * s, Math.cos(a / 2)]; };
  function qDeMatriz(m) {
    const s = Math.hypot(m[0], m[1], m[2]);
    const a = m[0] / s, b = m[4] / s, c = m[8] / s, d = m[1] / s, e = m[5] / s, f = m[9] / s, g = m[2] / s, h = m[6] / s, i = m[10] / s;
    let q; const t = a + e + i;
    if (t > 0) { const k = Math.sqrt(t + 1) * 2; q = [(h - f) / k, (c - g) / k, (d - b) / k, k / 4]; }
    else if (a > e && a > i) { const k = Math.sqrt(1 + a - e - i) * 2; q = [k / 4, (b + d) / k, (c + g) / k, (h - f) / k]; }
    else if (e > i) { const k = Math.sqrt(1 + e - a - i) * 2; q = [(b + d) / k, k / 4, (f + h) / k, (c - g) / k]; }
    else { const k = Math.sqrt(1 + i - a - e) * 2; q = [(c + g) / k, (f + h) / k, k / 4, (d - b) / k]; }
    return q;
  }
  function qMistura(a, b, t) {
    let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
    const s = d < 0 ? -1 : 1; d *= s;
    let ka = 1 - t, kb = t;
    if (d < 0.9995) { const th = Math.acos(d), sn = Math.sin(th); ka = Math.sin((1 - t) * th) / sn; kb = Math.sin(t * th) / sn; }
    const q = [0, 1, 2, 3].map((i) => a[i] * ka + b[i] * s * kb), l = Math.hypot(...q);
    return q.map((v) => v / l);
  }
  function compor(p, q, s) {
    const [x, y, z, w] = q;
    return [(1 - 2 * (y * y + z * z)) * s, 2 * (x * y + w * z) * s, 2 * (x * z - w * y) * s, 0,
      2 * (x * y - w * z) * s, (1 - 2 * (x * x + z * z)) * s, 2 * (y * z + w * x) * s, 0,
      2 * (x * z + w * y) * s, 2 * (y * z - w * x) * s, (1 - 2 * (x * x + y * y)) * s, 0,
      p[0], p[1], p[2], 1];
  }

  function iniciar(canvas) {
    const estreito = () => window.innerWidth < 900 && window.innerWidth / window.innerHeight < 0.9;
    const reduz = window.matchMedia('(prefers-reduced-motion: reduce)');
    const movel = window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 760;
    const motor = M.Motor(canvas, { mobile: movel });
    const at = M.Atelie(motor);
    const P = M.PEDRAS, T = M.METAIS;

    /* ---------- atores ---------- */
    const lap = M.geo.makeLapidation('oval');
    let corteAtual = 0;
    const forma = motor.shape(lap.at(0));

    const pedraMix = (a, b, t) => ({
      tint: V.lerp(a.tint, b.tint, t), ior: lerp(a.ior, b.ior, t), disp: lerp(a.disp, b.disp, t),
      density: lerp(a.density, b.density, t), gain: lerp(a.gain || 1, b.gain || 1, t),
    });
    const coresVitrine = [P.verde, P.rosa, P.paraiba, P.amarela, P.roxa, P.melancia];
    const petalas = [0, 1, 2, 3, 4, 5].map((i) => {
      const a = (i / 6) * TAU + 0.35;
      return {
        i, de: coresVitrine[i], para: i % 2 ? P.rosaclaro : P.rosa, q: at.petala(i),
        solto: [Math.cos(a) * (2.15 + (i % 3) * 0.18), Math.sin(a) * (1.3 + (i % 2) * 0.22), ((i * 7) % 5 - 2) * 0.38],
        eixo: [Math.sin(i * 2.1), 1, Math.cos(i * 1.7)], tam: 0.56 + ((i * 3) % 4) * 0.06,
      };
    });
    const extras = [
      ['esmeralda', P.verde, [-3.15, 0.15, -0.8], 0.5], ['redonda', P.diamante, [0.15, 0.1, 0.5], 0.62], ['almofada', P.paraiba, [3.2, -0.25, -0.6], 0.46],
      ['oval', P.amarela, [-0.85, 1.75, -1.2], 0.38], ['redonda', P.diamante, [1.25, -1.6, -0.3], 0.3], ['oval', P.rosa, [-1.45, -1.35, 0.4], 0.28],
    ].map(([f, mat, p, s], i) => ({ shape: at.forma(f), mat, p, s, eixo: [Math.cos(i), 0.8, Math.sin(i * 2)] }));

    const aro = at.aroPetala(T.rose);
    const verde = at.folhagem(T.rose);
    const miolo = at.miolo(T.rose);
    const colar = at.colar({});
    const aneis = {};
    const anelDe = (corte) => aneis[corte] || (aneis[corte] = at.anel({ corte, gema: P.verde }));
    const config = { pedra: 'verde', corte: 'oval', metal: 'ouro' };
    const giro = { y: -0.65, x: 0.48, v: 0, arrastando: false, troca: 0 };

    /* ---------- roteiro: posições em fração da tela ---------- */
    const base = {
      hx: 0.36, hy: 0.24, hs: 0.43, hrx: 0.2, hrz: -0.4, corte: 0,
      sx: -0.66, sy: 0.02, ss: 0.085,
      fx: 0, fy: 0.26, fs: 0, flor: 0,
      cx: 0.55, cy: 0, cs: 0, orbita: 0, luz: 1, ancora: 0,
    };
    const baseEstreita = { hx: 0.16, hy: 0.27, hs: 0.5, sx: -0.68, sy: 0.5, ss: 0.1 };
    /* [seção, posição, desktop, celular] — posição: número = progresso dentro da seção presa */
    const roteiro = [
      ['inicio', 0, {}, {}],
      ['sobre', 'meio', { hx: 0.68, hy: -0.02, hs: 0.36, hrz: -0.22, ss: 0 }, { hx: 0.62, hy: 0.65, hs: 0.14, ss: 0, luz: 0.8 }],
      ['lapidacao', 0, { hx: 0.34, hy: 0.0, hs: 0.5, hrx: 0.18, hrz: -0.3, luz: 1 }, { hx: 0.05, hy: 0.04, hs: 0.42, luz: 1 }],
      ['lapidacao', 0.1, { corte: 0 }, {}],
      ['lapidacao', 0.48, { corte: 0.52, hrx: 0.62, hrz: -0.2, hs: 0.56, hy: -0.05 }, { hs: 0.5, hy: 0.04 }],
      ['lapidacao', 0.86, { corte: 1, hrx: 0.98, hrz: -0.16, hs: 0.88, hy: 0.02 }, { hs: 0.8, hy: 0.08 }],
      ['lapidacao', 1, { hs: 0.92 }, { hs: 0.82 }],
      ['p-identidade', 'meio', { hx: 0, hy: 0.32, hs: 0.72, hrx: 0.98, hrz: 0.12 }, { hx: 0, hy: 0.3, hs: 0.8 }],
      ['p-riqueza', 'meio', { hs: 0, fx: 0, fy: 0.27, fs: 0.28, flor: 0 }, { hs: 0, fy: 0.28, fs: 0.27 }],
      ['p-natureza', 'meio', { fy: 0.37, fs: 0.255, flor: 1 }, { fy: 0.28, fs: 0.29 }],
      ['historia', 'topo', { fx: 0.46, fy: -0.02, fs: 0.31 }, { fx: 0.55, fy: 0.64, fs: 0.12, luz: 0.8 }],
      ['historia', 0.3, {}, { fs: 0 }],
      ['historia', 'fim', { fx: 0.52, fy: 0.05, fs: 0.28 }, { fs: 0, fy: 0.64 }],
      ['colecao', 0, { fs: 0, hs: 0, corte: 1 }, { fs: 0, hs: 0 }],
      ['colecao', 1, {}, {}],
      ['atelie', 'topo', { hs: 0, luz: 1 }, { hs: 0, luz: 1 }],
      ['atelie', 'fim', { cs: 0 }, {}],
      ['cuidado', 'meio', { cx: 0.52, cy: -0.04, cs: 0.34 }, { cx: 0.55, cy: 0.66, cs: 0.12, luz: 0.8 }],
      ['cuidado', 'fim', {}, { cs: 0 }],
      ['compromissos', 'topo', { cs: 0 }, {}],
      ['compromissos', 'fim', { cs: 0, orbita: 0 }, {}],
      ['legado', 0, { orbita: 1, luz: 1 }, { orbita: 1, luz: 1 }],
      ['legado', 1, { orbita: 1 }, {}],
      ['contato', 'meio', { orbita: 0, ancora: 1, hx: 0.5, hy: 0, hs: 0.6, hrx: 0.92, hrz: -0.3, corte: 1, luz: 1 }, { hx: 0, hy: 0.4, hs: 0.4 }],
    ];

    let quadros = [];
    /* altura estável da tela: no celular a barra do navegador aparece e some durante a rolagem */
    const regua = document.createElement('div');
    regua.setAttribute('aria-hidden', 'true');
    regua.style.cssText = 'position:fixed;top:0;left:0;width:0;height:100vh;height:100svh;visibility:hidden;pointer-events:none';
    document.body.appendChild(regua);
    const alturaTela = () => regua.offsetHeight || window.innerHeight;
    /* encaixa a peça no espaço livre acima do texto, em qualquer formato de tela */
    function ajustar(id, el, q) {
      const vh = alturaTela(), vw = window.innerWidth, hh = Math.tan(PI / 12) * 10, hw = hh * vw / vh;
      const u = Math.min(hh, hw * 1.35) / hh, topo = 68;
      /* [tamanho, altura, quanto a peça ocupa por unidade de tamanho, desvio do centro] */
      let campo, base_;
      if (id === 'inicio') {
        const alvoEl = el.querySelector(estreito() ? 'h1' : '.inicio-pe p');
        campo = ['hs', 'hy', 2.9, 0]; base_ = alvoEl.getBoundingClientRect().top - el.getBoundingClientRect().top - 12;
      } else if (id.startsWith('p-')) {
        campo = id === 'p-identidade' ? ['hs', 'hy', 0.95, 0] : id === 'p-riqueza' ? ['fs', 'fy', 4.0, 0] : ['fs', 'fy', 4.4, 0.6];
        base_ = el.querySelector('h2').offsetTop - 4;
      } else return q;
      const fim = Math.max(base_, topo + vh * 0.4), livre = (fim - topo) / vh * 2;
      const s = Math.min(q[campo[0]], livre / (campo[2] * u));
      const meio = 1 - (topo + fim) / vh;
      const o = Object.assign({}, q);
      o[campo[0]] = s;
      /* só desce ou sobe quando precisou encolher; senão respeita o desenho original */
      if (s < q[campo[0]] - 1e-4 || id === 'p-natureza') o[campo[1]] = meio + campo[3] * s * u;
      if (id === 'inicio') {
        if (vh < 500) o.ss = 0;
        /* a pedra não entra na barra do topo */
        if (vh * (1 - o.hy) / 2 - campo[2] * o.hs * u * vh / 4 < topo) o.hy = 1 - 2 * (topo / vh + campo[2] * o.hs * u / 4);
      }
      return o;
    }
    function medir() {
      const vh = alturaTela(), e = estreito();
      let acc = Object.assign({}, base, e ? baseEstreita : {});
      quadros = [];
      for (const [id, pos, d, m] of roteiro) {
        const el = document.getElementById(id); if (!el) continue;
        const r = el.getBoundingClientRect(), topo = r.top + window.scrollY, alt = r.height;
        let y;
        if (typeof pos === 'number') y = topo + pos * Math.max(0, alt - vh);
        else if (pos === 'meio') y = topo + alt / 2 - vh / 2;
        else if (pos === 'topo') y = topo - vh * 0.08;
        else y = topo + alt - vh * 0.92;
        acc = Object.assign({}, acc, d, e ? m : {});
        quadros.push({ y: Math.max(quadros.length ? quadros[quadros.length - 1].y + 1 : 0, y), e: ajustar(id, el, acc) });
      }
    }
    function alvo(y) {
      if (y <= quadros[0].y) return quadros[0].e;
      for (let i = 0; i < quadros.length - 1; i++) {
        const a = quadros[i], b = quadros[i + 1];
        if (y <= b.y) {
          const t = (y - a.y) / (b.y - a.y), s = suave(t), o = {};
          for (const k in a.e) o[k] = lerp(a.e[k], b.e[k], k === 'corte' ? t : s);
          return o;
        }
      }
      return quadros[quadros.length - 1].e;
    }

    /* ---------- laço ---------- */
    let atual = null, tAnt = performance.now(), tempo = 0, escala = 1, soma = 0, medidos = 0, contador = 0, subidas = 0, metade = false, conferido = false, pausado = false;
    const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
    window.addEventListener('pointermove', (ev) => { mouse.x = ev.clientX / window.innerWidth * 2 - 1; mouse.y = ev.clientY / window.innerHeight * 2 - 1; }, { passive: true });
    const palco = document.getElementById('palco-anel'), palcoFim = document.getElementById('palco-contato');

    function tamanho() {
      const dpr = Math.min(window.devicePixelRatio || 1, movel ? 1.35 : 1.5);
      motor.resize(canvas.clientWidth * dpr, canvas.clientHeight * dpr, escala);
    }

    const itens = [];
    const por = (parte, m, mat, metal) => itens.push(parte.shape
      ? { shape: parte.shape, mat: mat || parte.mat, model: M4.mul(m, parte.local || M4.id()) }
      : { mesh: parte.mesh, metal: metal || parte.metal, model: M4.mul(m, parte.local || M4.id()) });

    function desenhar(e, dt) {
      itens.length = 0;
      const W = canvas.clientWidth, H = canvas.clientHeight;
      const cheio = Math.tan(PI / 12) * 10, hw = cheio * W / H, wpp = 2 * cheio / H;
      /* hh: metade da altura sempre visível; topoY: centro dela dentro da tela 3D */
      const vis = Math.min(1, alturaTela() / H), hh = cheio * vis, topoY = cheio - hh, un = Math.min(hh, hw * 1.35);
      const alt = (v) => topoY + v * hh;
      /* posição de um elemento da página, em unidades da cena */
      const noPalco = (r) => ({ x: (r.left + r.width / 2 - W / 2) * wpp, y: -(r.top + r.height / 2 - H / 2) * wpp });
      const anim = reduz.matches ? 0 : 1, t = tempo * anim;
      const px = mouse.sx * anim, py = mouse.sy * anim;

      /* pedra principal */
      if (e.hs > 0.005) {
        const c = Math.round(clamp(e.corte) * 300) / 300;
        if (c !== corteAtual) { corteAtual = c; motor.update(forma, lap.at(c)); }
        let s = e.hs * un, x = e.hx * hw, yy = alt(e.hy);
        const solto = 1 - 0.75 * suave(c);
        if (e.ancora > 0.001 && palcoFim) { /* no fim, a pedra pousa no espaço do contato e rola junto */
          const r = palcoFim.getBoundingClientRect(), p = noPalco(r), a = suave(e.ancora);
          x = lerp(x, p.x, a); yy = lerp(yy, p.y, a);
          s = lerp(s, Math.min(r.height * 0.56, r.width * 0.44) * wpp, a);
        }
        const m = M4.chain(
          M4.t(x, yy + Math.sin(t * 0.7) * 0.05, 0),
          M4.rz(e.hrz + Math.sin(t * 0.23) * 0.06), M4.rx(e.hrx + py * 0.16 + Math.sin(t * 0.37) * 0.07 * (0.3 + c)),
          M4.ry(0.6 + t * 0.22 * solto + Math.sin(t * 0.31) * 0.35 * c + px * 0.35 + window.scrollY * 0.0006 * solto * anim), M4.s(s));
        const mat = c < 0.999 ? Object.assign({}, P.bruta, { bi: 2 }) : pedraMix(P.bruta, P.verde, 1);
        itens.push({ shape: forma, mat, model: m });
      }
      /* diamante companheiro da abertura */
      if (e.ss > 0.004) por({ shape: at.forma('redonda') }, M4.chain(M4.t(e.sx * hw + px * 0.1, alt(e.sy) + Math.sin(t * 0.9 + 2) * 0.09, -0.4), M4.rz(0.4), M4.rx(1.1 + Math.sin(t * 0.5) * 0.25), M4.ry(t * 0.35), M4.s(e.ss * un)), P.diamante);

      /* constelação de pedras que se reúne em flor */
      if (e.fs > 0.004) {
        const f = suave(e.flor), s = e.fs * un;
        const grupo = M4.chain(M4.t(e.fx * hw, alt(e.fy), 0), M4.s(s), M4.ry(px * 0.22 + Math.sin(t * 0.33) * 0.18), M4.rx(py * 0.12));
        const frente = M4.chain(M4.rz(0.2 + Math.sin(t * 0.21) * 0.07 + (1 - f) * 1.2), M4.rx(1.28));
        const qf = qDeMatriz(frente);
        const aperto = estreito() ? 0.62 : 1;
        for (const p of petalas) {
          const alvoM = M4.mul(frente, at.orient(p.q.p, p.q.y, p.q.z, p.q.s));
          const k = suave(clamp(e.flor * 1.25 - p.i * 0.05));
          const solto = [p.solto[0] * aperto, p.solto[1] + Math.sin(t * 0.6 + p.i) * 0.14, p.solto[2]];
          const pos = V.lerp(solto, [alvoM[12], alvoM[13], alvoM[14]], k);
          const qs = qEixo(p.eixo[0], p.eixo[1], p.eixo[2], t * 0.45 + p.i * 1.3);
          const q = qMistura(qs, qDeMatriz(alvoM), k);
          const m = M4.mul(grupo, compor(pos, q, lerp(p.tam, p.q.s, k)));
          itens.push({ shape: at.forma('gota'), mat: pedraMix(p.de, p.para, k).tint && Object.assign(pedraMix(p.de, p.para, k), k < 0.5 && p.de.bi ? { bi: p.de.bi, tint2: V.lerp(p.de.tint2, p.para.tint, k * 2) } : {}), model: m });
          const b = suave((e.flor - 0.72) / 0.28);
          if (b > 0.01) itens.push({ mesh: aro.mesh, metal: T.rose, model: M4.mul(m, M4.s(1 + (1 - b) * 0.5, b, 1 + (1 - b) * 0.5)) });
        }
        for (let i = 0; i < extras.length; i++) {
          const x = extras[i], some = 1 - suave(e.flor * 1.7);
          if (some < 0.02) continue;
          const pos = [x.p[0] * aperto * (0.3 + 0.7 * some), (x.p[1] + Math.sin(t * 0.5 + i * 2) * 0.18) * some, x.p[2] * some];
          itens.push({ shape: x.shape, mat: x.mat, model: M4.mul(grupo, compor(pos, qEixo(x.eixo[0], x.eixo[1], x.eixo[2], t * 0.5 + i), x.s * some)) });
        }
        const nasce = suave((e.flor - 0.45) / 0.55);
        if (nasce > 0.01) {
          const g = M4.mul(grupo, frente);
          por(verde, M4.mul(g, M4.s(nasce)));
          for (const parte of miolo) por(parte, M4.mul(g, M4.s(nasce)));
        }
      }

      /* pingente (atendimento) */
      if (e.cs > 0.004) {
        const m = M4.chain(M4.t(e.cx * hw, alt(e.cy) - e.cs * un * 0.15, 0), M4.rz(Math.sin(t * 0.8) * 0.05), M4.ry(Math.sin(t * 0.45) * 0.5 + px * 0.25), M4.s(e.cs * un));
        for (const parte of colar) por(parte, m);
      }

      /* órbita final */
      if (e.orbita > 0.01) {
        const o = suave(e.orbita), todas = estreito() ? 10 : 14;
        for (let i = 0; i < todas; i++) {
          const a = (i / todas) * TAU + window.scrollY * 0.0011 * anim + t * 0.06;
          const f = ['gota', 'redonda', 'oval', 'esmeralda', 'almofada'][i % 5];
          const mat = [P.verde, P.diamante, P.rosa, P.paraiba, P.amarela, P.diamante, P.roxa][i % 7];
          const raio = 1 + (1 - o) * 0.9;
          const baixa = H * vis < 520;
          let x = Math.cos(a) * hw * (baixa ? 0.88 : 0.78) * raio, y = Math.sin(a) * hh * (baixa ? 0.86 : 0.7) * raio;
          if (estreito()) { /* no celular as pedras ficam acima e abaixo do texto */
            const lado = i % 2 ? 1 : -1, k = Math.floor(i / 2);
            x = Math.sin(a * 1.6 + k) * hw * 0.78;
            y = lado * hh * (0.52 + 0.24 * ((k * 0.618) % 1) + Math.sin(a + k) * 0.03) * raio;
          }
          const s = un * (estreito() ? 0.085 : 0.1) * (1 + 0.45 * Math.sin(i * 2.7)) * o;
          itens.push({ shape: at.forma(f), mat, model: compor([x, y + topoY, Math.sin(a * 2 + i) * 0.5], qEixo(Math.sin(i), 1, Math.cos(i * 3), t * 0.5 + i * 1.7 + window.scrollY * 0.002 * anim), s) });
        }
      }

      /* anel do ateliê, preso ao palco da página */
      if (palco) {
        const r = palco.getBoundingClientRect();
        if (r.bottom > -40 && r.top < H + 40 && r.width > 10) {
          const { x: cx, y: cy } = noPalco(r);
          if (!giro.arrastando) { giro.y += (giro.v + 0.22 * anim) * dt; giro.v *= Math.exp(-dt * 2.5); }
          giro.troca *= Math.exp(-dt * 4);
          const s = Math.min(r.height * wpp / 3.55, r.width * wpp / 2.7) * (1 - giro.troca * 0.12);
          const m = M4.chain(M4.t(cx, cy, 0), M4.s(s), M4.rx(giro.x + py * 0.05), M4.ry(giro.y + giro.troca * 2.2), M4.t(0, -0.42, 0));
          const partes = anelDe(config.corte);
          partes.forEach((parte, i) => {
            if (i === 0) por(parte, m, P[config.pedra]);
            else por(parte, m, null, T[config.metal]);
          });
        }
      }
    }

    function desistir(motivo) { /* troca a cena pelas imagens, sem deixar a tela vazia */
      pausado = true; document.documentElement.classList.add('sem-3d'); console.warn('3D desligado:', motivo);
    }
    function quadro(agora) {
      if (pausado) return;
      requestAnimationFrame(quadro);
      const bruto = agora - tAnt;
      if (document.hidden || document.documentElement.classList.contains('travado')) { tAnt = agora; return; }
      contador++;
      if (metade && contador % 2) return; /* aparelho lento: um quadro sim, um não, para a rolagem ficar livre */
      const dt = Math.min(0.05, bruto / 1000); tAnt = agora; tempo += dt;
      const y = window.scrollY, H = alturaTela();
      const a = alvo(y);
      if (!atual || reduz.matches) atual = Object.assign({}, a);
      else { const k = 1 - Math.exp(-dt * 9); for (const n in a) atual[n] += (a[n] - atual[n]) * k; }
      mouse.sx += (mouse.x - mouse.sx) * Math.min(1, dt * 3); mouse.sy += (mouse.y - mouse.sy) * Math.min(1, dt * 3);
      /* resolução adaptável: abaixo de uns 26 quadros por segundo, reduz o peso */
      /* os primeiros segundos (carregamento) não contam */
      if (!metade && tempo > 2.5 && bruto < 400) {
        soma += bruto; medidos++;
        if (medidos === 30) {
          const media = soma / medidos; soma = 0; medidos = 0;
          if (media > 38) { if (escala > 0.5) escala = Math.max(0.5, escala * 0.78); else if (media > 55) metade = true; }
          else if (media < 21 && escala < 1 && subidas < 3) { escala = Math.min(1, escala * 1.2); subidas++; }
        }
      }
      try {
        tamanho();
        desenhar(atual, dt);
        /* no celular, telas só com poeira de luz não precisam de todos os quadros */
        if (movel && !itens.length && contador % 3) return;
        motor.render({ items: itens, time: reduz.matches ? 0 : tempo, scroll: y / H * 0.35, dim: atual.luz, spin: reduz.matches ? 0 : Math.sin(tempo * 0.17) * 0.35 + mouse.sx * 0.45 + y * 0.00018 });
        if (!conferido && itens.length) { conferido = true; const erro = motor.gl.getError(); if (erro) desistir('erro WebGL ' + erro); }
      } catch (erro) { desistir(erro.message); }
    }

    medir(); tamanho();
    window.addEventListener('resize', () => { medir(); });
    if ('ResizeObserver' in window) new ResizeObserver(medir).observe(document.body);
    if (document.fonts) document.fonts.ready.then(medir);
    canvas.addEventListener('webglcontextlost', (ev) => { ev.preventDefault(); pausado = true; document.documentElement.classList.add('sem-3d'); });
    requestAnimationFrame(quadro);

    return {
      medir,
      escolher(chave, valor) { config[chave] = valor; if (chave !== 'metal') giro.troca = 1; else giro.troca = 0.5; },
      arrastar: {
        comecar() { giro.arrastando = true; giro.v = 0; },
        mover(dx, dy) { giro.y += dx * 0.011; giro.x = clamp(giro.x + dy * 0.006, -0.15, 1.25); giro.v = dx * 0.35; },
        soltar() { giro.arrastando = false; },
      },
      estado: () => ({ atual, escala, metade, itens: itens.length, quadros: quadros.length }),
    };
  }

  M.iniciarCena = iniciar;
})();
