// Servidor local da página da Marapor. Uso: node servidor.js  (abre em http://localhost:8895)
// Com --rede, o celular conectado no mesmo Wi-Fi também consegue abrir.
const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { exec } = require('child_process');

const porta = Number(process.env.PORT) || 8895;
const naRede = process.argv.includes('--rede');
const raiz = __dirname;
const tipos = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.png': 'image/png' };
const publicos = new Set(['css', 'js', 'img', 'index.html']);

http.createServer((req, res) => {
  let caminho;
  try { caminho = decodeURIComponent(req.url.split('?')[0]); } catch { caminho = ''; }
  if (caminho === '/') caminho = '/index.html';
  const arquivo = path.normalize(path.join(raiz, caminho));
  const relativo = path.relative(raiz, arquivo);
  if (relativo.startsWith('..') || !publicos.has(relativo.split(path.sep)[0])) { res.writeHead(404).end('Não encontrado'); return; }
  fs.readFile(arquivo, (erro, dados) => {
    if (erro) { res.writeHead(404).end('Não encontrado'); return; }
    res.writeHead(200, { 'Content-Type': tipos[path.extname(arquivo)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(dados);
  });
}).listen(porta, naRede ? '0.0.0.0' : '127.0.0.1', () => {
  console.log('Marapor no computador:  http://localhost:' + porta);
  if (naRede) Object.values(os.networkInterfaces()).flat().filter((i) => i && i.family === 'IPv4' && !i.internal)
    .forEach((i) => console.log('Marapor no celular:     http://' + i.address + ':' + porta));
  if (process.argv.includes('--abrir') && process.platform === 'win32') exec('start "" http://localhost:' + porta);
});
