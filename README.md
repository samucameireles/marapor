# Marapor

Página inicial do e-commerce da **Marapor**, empresa **fictícia** de alta joalheria criada para um trabalho acadêmico sobre Código de Conduta. Nada está à venda: peças, preços e serviços são ilustrativos.

## Como abrir

- **Mais simples:** dê dois cliques em `abrir.bat` (Windows). Se não houver Node.js, ele abre o `index.html` direto no navegador.
- **Pelo terminal:** `node servidor.js` e acesse `http://localhost:8895`.
- **No celular, no mesmo Wi-Fi:** `node servidor.js --rede` e abra o endereço que aparecer.

A internet só é usada para carregar a fonte (Erode, do Fontshare). Sem internet, a página usa uma fonte do próprio aparelho.

## Para apresentar

Clique em **Apresentar** no topo (no celular, "Modo apresentação" dentro do Menu): a página rola sozinha, do começo ao fim, e recomeça. Qualquer toque, clique ou tecla interrompe.

## O que a página tem

1. A pedra bruta que é lapidada conforme a rolagem.
2. Os três pilares: identidade, riqueza e natureza (uma pedra, várias pedras, uma flor).
3. A história de 1901.
4. Coleção Flora, com sacola de compras de demonstração.
5. Ateliê: monte um anel em 3D (pedra, lapidação, metal e aro).
6. Serviços, compromissos, legado e contato.

## Como foi feita

HTML, CSS e JavaScript, sem bibliotecas. As pedras e joias são geradas em código e desenhadas em WebGL2 (`js/gemas.js`, `js/motor.js`, `js/joias.js`); o roteiro da rolagem está em `js/cena.js`. As imagens em `img/` são renderizações desse mesmo motor (`ferramentas/fotografar.js`).

Em aparelhos sem suporte a 3D, a página mostra as imagens no lugar da cena.
