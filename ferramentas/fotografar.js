// Gera as imagens em img/ usando o Chrome sem janela.
// Uso: node ferramentas/fotografar.js [id ...]
const fs = require('fs');
const path = require('path');
/* precisa do puppeteer-core (npm install puppeteer-core) ou de PUPPETEER apontando para ele */
const puppeteer = require(process.env.PUPPETEER || 'puppeteer-core');

const raiz = path.resolve(__dirname, '..');
const CHROME = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const lista = {
  ipe: [1440, 960], vitoria: [1440, 960], quaresmeira: [1440, 960], orquidea: [1440, 960], aguape: [1440, 960], mata: [1440, 960],
  retrato: [640, 640], bruta: [1200, 1200], lapidada: [1200, 1200],
};

(async () => {
  const pedidos = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(lista);
  const b = await puppeteer.launch({ executablePath: CHROME, headless: 'new', args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--allow-file-access-from-files'] });
  const p = await b.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warn') erros.push(m.text()); });
  await p.goto('file:///' + path.join(raiz, 'ferramentas', 'estudio.html').replace(/\\/g, '/'));
  fs.mkdirSync(path.join(raiz, 'img'), { recursive: true });
  for (const id of pedidos) {
    const [w, h] = lista[id];
    const t = Date.now();
    const url = await p.evaluate((a, b2, c) => window.foto(a, b2, c), id, w, h).catch((e) => { erros.push(e.message); return null; });
    if (!url) break;
    fs.writeFileSync(path.join(raiz, 'img', id + '.jpg'), Buffer.from(url.split(',')[1], 'base64'));
    console.log(id, w + 'x' + h, Date.now() - t, 'ms');
  }
  if (erros.length) console.log('ERROS:\n' + erros.join('\n').slice(0, 4000));
  await b.close();
})();
