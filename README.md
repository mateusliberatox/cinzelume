# Cinzelume (protótipo)

Idle RPG de navegador em pixel art e fantasia sombria. Este é o MVP jogável:

- Classe **Vigia de Ferro**, níveis 1 a 90
- 3 mapas (Campos de Cinza, Bosque Sussurrante, Catacumbas de Vela) e o chefe **Bispo de Cera**
- Combate automático, escolha de mapa e ordem das skills, distribuição de atributos
- Inventário com 10 slots, equipar, vender, auto-venda e refino +1 a +5
- Progresso offline (até 8 h, rendendo 70%) e save no navegador com exportar/importar

Os números vêm da planilha de balanceamento v0.1. Pra rebalancear, mexa em `js/data.js`.

## Trocar a arte

A arte é provisória e é desenhada pelo código (`js/sprites.js`). Pra trocar, gere a imagem nova
(PNG, fundo transparente, 64x64) e salve em `assets/sprites/<id>.png`, por exemplo `heroi-vigia.png` ou `bispo-de-cera.png`.
Os ids estão no topo de `js/sprites.js`. O jogo usa o PNG sozinho quando ele existe.

## Rodar

É um site estático, sem build: abra `index.html` ou publique a pasta como está (Vercel, Netlify, GitHub Pages).
