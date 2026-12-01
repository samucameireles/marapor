/* Marapor · interface: rolagem, loja, ateliê, sacola e modo apresentação */
(function () {
  'use strict';
  const M = window.Marapor;
  const raiz = document.documentElement;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => Array.from(c.querySelectorAll(s));
  const reduz = window.matchMedia('(prefers-reduced-motion: reduce)');
  const largo = window.matchMedia('(min-width: 900px) and (min-height: 560px)');
  const clamp = (v) => Math.min(1, Math.max(0, v));
  const reais = (v) => 'R$ ' + v.toLocaleString('pt-BR');

  /* ---------- 3D (com imagens de reserva se o aparelho não suportar) ---------- */
  let cena = null;
  try { cena = M.iniciarCena($('#cena')); } catch (erro) { console.warn('3D indisponível:', erro.message); raiz.classList.add('sem-3d'); }

  /* ---------- entradas suaves ---------- */
  const entradas = $$('.entra');
  if ('IntersectionObserver' in window && !reduz.matches) {
    const grupos = new Map();
    entradas.forEach((el) => { const s = el.closest('section, article'); const n = grupos.get(s) || 0; el.style.setProperty('--i', n % 6); grupos.set(s, n + 1); });
    const olho = new IntersectionObserver((lista) => lista.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('visto'); olho.unobserve(e.target); } }), { rootMargin: '0px 0px -6% 0px' });
    entradas.forEach((el) => olho.observe(el));
  } else entradas.forEach((el) => el.classList.add('visto'));
  requestAnimationFrame(() => raiz.classList.add('pronto'));

  /* ---------- rolagem: lapidação e vitrine ---------- */
  const lap = $('#lapidacao'), passos = $$('.passo'), valor = $('#lap-valor'), barra = $('#lap-barra');
  const colecao = $('#colecao'), vitrine = $('#vitrine'), barraTopo = $('.barra');
  const presas = [$('#lapidacao'), $('#pilares'), $('#legado')];
  let percurso = 0;
  const progresso = (el) => { const r = el.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - window.innerHeight)); };

  function medirVitrine() {
    if (largo.matches && !reduz.matches) {
      colecao.classList.add('presa');
      percurso = Math.max(0, vitrine.scrollWidth - document.documentElement.clientWidth);
      /* no máximo cerca de duas telas e meia de rolagem presa */
      colecao.style.height = Math.round(window.innerHeight + Math.min(percurso, window.innerHeight * 2.5)) + 'px';
    } else { colecao.classList.remove('presa'); colecao.style.height = ''; vitrine.style.transform = ''; percurso = 0; }
    cena && cena.medir();
  }
  function aoRolar() {
    const p = progresso(lap), corte = clamp((p - 0.1) / 0.76);
    const pct = Math.round(corte * 100);
    valor.textContent = pct + '%'; barra.setAttribute('aria-valuenow', pct); barra.firstElementChild.style.transform = 'scaleX(' + corte + ')';
    passos.forEach((el) => el.classList.toggle('ativo', p >= +el.dataset.de && p < +el.dataset.ate));
    if (percurso) vitrine.style.transform = 'translate3d(' + (-progresso(colecao) * percurso) + 'px,0,0)';
    /* a barra ganha fundo quando passa sobre texto */
    const y = window.scrollY;
    const solta = presas.some((el) => { const r = el.getBoundingClientRect(); return r.top <= 0 && r.bottom > window.innerHeight * 0.6; });
    barraTopo.classList.toggle('cheia', y > 40 && !solta);
    const comp = $('#compromissos').getBoundingClientRect();
    barraTopo.classList.toggle('clara', comp.top <= 34 && comp.bottom > 34);
  }
  let pedido = false;
  window.addEventListener('scroll', () => { if (!pedido) { pedido = true; requestAnimationFrame(() => { pedido = false; aoRolar(); }); } }, { passive: true });
  window.addEventListener('resize', () => { medirVitrine(); aoRolar(); });
  medirVitrine(); aoRolar();
  window.addEventListener('load', () => { medirVitrine(); aoRolar(); });
  /* teclado: ao focar uma peça fora da tela, a vitrine presa rola até ela */
  vitrine.addEventListener('focusin', (ev) => {
    if (!percurso) return;
    $('.col-palco').scrollLeft = 0;
    const item = ev.target.closest('.peca');
    const alvo = clamp((item.offsetLeft - window.innerWidth * 0.25) / percurso);
    const topo = colecao.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: topo + alvo * (colecao.offsetHeight - window.innerHeight), behavior: 'auto' });
  });

  /* ---------- menu no celular ---------- */
  const abreMenu = $('#abre-menu');
  const menu = (abrir) => { abreMenu.setAttribute('aria-expanded', abrir); barraTopo.classList.toggle('aberta', abrir); abreMenu.textContent = abrir ? 'Fechar' : 'Menu'; };
  abreMenu.addEventListener('click', () => menu(abreMenu.getAttribute('aria-expanded') !== 'true'));
  $$('#menu a').forEach((a) => a.addEventListener('click', () => menu(false)));
  window.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') menu(false); });

  /* ---------- sacola ---------- */
  let sacola = [];
  try { sacola = JSON.parse(sessionStorage.getItem('marapor-sacola') || '[]'); } catch (e) { sacola = []; }
  const lista = $('#itens'), avisoFlutua = $('#flutua');
  let relogio;
  function desenharSacola() {
    $('#conta').textContent = sacola.length;
    lista.textContent = '';
    sacola.forEach((item, i) => {
      const li = document.createElement('li');
      const img = document.createElement('img'); img.src = 'img/' + item.img + '.jpg'; img.alt = '';
      const corpo = document.createElement('div');
      const h = document.createElement('h3'); h.textContent = item.nome;
      const d = document.createElement('p'); d.textContent = item.desc;
      const v = document.createElement('p'); v.className = 'preco'; v.textContent = reais(item.preco);
      const x = document.createElement('button'); x.type = 'button'; x.className = 'texto'; x.textContent = 'Remover';
      x.setAttribute('aria-label', 'Remover ' + item.nome);
      x.addEventListener('click', () => { sacola.splice(i, 1); desenharSacola(); const prox = $$('#itens button')[Math.min(i, sacola.length - 1)]; (prox || $('#sacola [data-fechar]')).focus(); });
      corpo.append(h, d, v, x); li.append(img, corpo); lista.append(li);
    });
    $('#vazia').hidden = sacola.length > 0; $('#pe-sacola').hidden = sacola.length === 0;
    $('#soma').textContent = reais(sacola.reduce((s, i) => s + i.preco, 0));
    $('#aviso').textContent = '';
    try { sessionStorage.setItem('marapor-sacola', JSON.stringify(sacola)); } catch (e) { /* navegação privada */ }
  }
  function adicionar(item, botao) {
    sacola.push(item); desenharSacola();
    avisoFlutua.textContent = item.nome + ' está na sacola'; avisoFlutua.classList.add('visivel');
    clearTimeout(relogio); relogio = setTimeout(() => avisoFlutua.classList.remove('visivel'), 2600);
    const antes = botao.textContent; botao.textContent = 'Adicionado'; botao.disabled = true;
    setTimeout(() => { botao.textContent = antes; botao.disabled = false; }, 1200);
  }
  $$('[data-add]').forEach((b) => b.addEventListener('click', () => {
    const p = M.PECAS.find((x) => x.id === b.dataset.add);
    adicionar({ nome: p.nome, desc: p.desc, preco: p.preco, img: p.id }, b);
  }));
  $('#finalizar').addEventListener('click', () => { $('#aviso').textContent = 'Demonstração acadêmica: nenhuma compra é processada.'; });
  desenharSacola();

  $$('[data-abrir]').forEach((b) => b.addEventListener('click', () => { pararApresentacao(); document.getElementById(b.dataset.abrir).showModal(); raiz.classList.add('travado'); }));
  $$('dialog').forEach((d) => {
    d.addEventListener('close', () => raiz.classList.remove('travado'));
    d.addEventListener('click', (ev) => { if (ev.target === d || ev.target.hasAttribute('data-fechar')) d.close(); });
  });

  /* ---------- ateliê ---------- */
  const monta = $('#monta');
  const PRECO = {
    base: 9800,
    pedra: { verde: 5000, rosa: 5600, paraiba: 31000, amarela: 3800, roxa: 3200, melancia: 6400, diamante: 38000 },
    corte: { oval: 0, redonda: 600, esmeralda: 900, almofada: 500 },
    metal: { ouro: 0, rose: 400, platina: 4200 },
  };
  const escolha = () => { const f = new FormData(monta); return { pedra: f.get('pedra'), corte: f.get('corte'), metal: f.get('metal'), aro: f.get('aro') }; };
  const precoAnel = (e) => PRECO.base + PRECO.pedra[e.pedra] + PRECO.corte[e.corte] + PRECO.metal[e.metal];
  function atualizarAnel() {
    const e = escolha();
    $('#preco-anel').textContent = reais(precoAnel(e));
    $('#n-pedra').textContent = M.PEDRAS[e.pedra].nome;
  }
  monta.addEventListener('change', (ev) => { if (cena && ev.target.name !== 'aro') cena.escolher(ev.target.name, ev.target.value); atualizarAnel(); });
  monta.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const e = escolha(), nomeCorte = $('input[name=corte]:checked + span').textContent.toLowerCase();
    const img = { verde: 'vitoria', rosa: 'orquidea', paraiba: 'aguape', amarela: 'ipe', roxa: 'quaresmeira', melancia: 'orquidea', diamante: 'mata' }[e.pedra];
    adicionar({ nome: 'Anel sob medida', desc: `${M.PEDRAS[e.pedra].nome}, lapidação ${nomeCorte}, ${M.METAIS[e.metal].nome.toLowerCase()}, aro ${e.aro}`, preco: precoAnel(e), img }, $('.botao', monta));
  });
  /* o navegador pode restaurar escolhas ao recarregar */
  window.addEventListener('pageshow', () => { const e = escolha(); if (cena) ['pedra', 'corte', 'metal'].forEach((k) => cena.escolher(k, e[k])); atualizarAnel(); });

  const palco = $('#palco-anel');
  let ultimo = null;
  palco.addEventListener('pointerdown', (ev) => { if (!cena) return; ultimo = [ev.clientX, ev.clientY]; palco.setPointerCapture(ev.pointerId); cena.arrastar.comecar(); palco.classList.add('girando'); });
  palco.addEventListener('pointermove', (ev) => { if (!ultimo) return; cena.arrastar.mover(ev.clientX - ultimo[0], ev.pointerType === 'touch' ? 0 : ev.clientY - ultimo[1]); ultimo = [ev.clientX, ev.clientY]; });
  const soltar = () => { if (!ultimo) return; ultimo = null; cena.arrastar.soltar(); palco.classList.remove('girando'); };
  palco.addEventListener('pointerup', soltar); palco.addEventListener('pointercancel', soltar);
  palco.addEventListener('keydown', (ev) => {
    const d = { ArrowLeft: [-28, 0], ArrowRight: [28, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[ev.key];
    if (!d || !cena) return;
    ev.preventDefault(); cena.arrastar.comecar(); cena.arrastar.mover(d[0], d[1]); cena.arrastar.soltar();
  });

  /* ---------- modo apresentação (para a exposição) ---------- */
  const parar = $('#parar');
  let andando = 0, pos = 0, antes = 0, espera = 0;
  function passo(t) {
    if (!andando) return;
    const dt = Math.min(0.05, (t - antes) / 1000 || 0.016); antes = t;
    const fim = raiz.scrollHeight - window.innerHeight;
    if (espera > 0) { espera -= dt; if (espera <= 0 && pos >= fim - 1) { pos = 0; window.scrollTo(0, 0); espera = 3.5; } }
    else {
      pos = Math.min(fim, pos + window.innerHeight * 0.17 * dt);
      window.scrollTo(0, pos);
      if (pos >= fim - 1) espera = 5;
    }
    andando = requestAnimationFrame(passo);
  }
  function apresentar() {
    menu(false); raiz.classList.add('apresentando'); parar.hidden = false;
    pos = window.scrollY; if (pos >= raiz.scrollHeight - window.innerHeight - 4) pos = 0;
    window.scrollTo(0, pos); espera = pos < 10 ? 2.5 : 0; antes = performance.now();
    cancelAnimationFrame(andando); andando = requestAnimationFrame(passo);
  }
  function pararApresentacao() { if (!andando) return; cancelAnimationFrame(andando); andando = 0; parar.hidden = true; raiz.classList.remove('apresentando'); }
  $$('[data-apresentar]').forEach((b) => b.addEventListener('click', () => { b.blur(); apresentar(); }));
  parar.addEventListener('click', pararApresentacao);
  ['wheel', 'touchstart', 'keydown'].forEach((n) => window.addEventListener(n, pararApresentacao, { passive: true }));
  window.addEventListener('pointerdown', (ev) => { if (!ev.target.closest('[data-apresentar]')) pararApresentacao(); });

  M.cena = cena;
})();
