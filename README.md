# Cinzelume (protótipo)

Idle RPG de navegador em pixel art e fantasia sombria. Este é o MVP jogável:

- Classe **Vigia de Ferro**, níveis 1 a 90
- 3 mapas (Campos de Cinza, Bosque Sussurrante, Catacumbas de Vela) e o chefe **Bispo de Cera**
- Combate automático, escolha de mapa e ordem das skills, distribuição de atributos
- Inventário com 10 slots, equipar, vender, auto-venda e refino +1 a +5
- Progresso offline (até 8 h, rendendo 70%) e save no navegador com exportar/importar

Os números vêm da planilha de balanceamento v0.1. Pra rebalancear, mexa em `js/data.js`.

## Trocar a arte

A arte é provisória. Os sprites ficam em `assets/sprites/`. Pra trocar, gere a imagem nova
(PNG ou SVG, fundo transparente, 64x64) e salve com o **mesmo nome do arquivo**. Se for PNG,
troque a extensão `.svg` por `.png` em `js/game.js` (busque por `assets/sprites/`) e em `js/data.js` (sprite do herói).

## Rodar

É um site estático, sem build: abra `index.html` ou publique a pasta como está (Vercel, Netlify, GitHub Pages).
