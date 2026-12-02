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

## Visual do herói (muda com o equipamento)

O herói no mapa é montado em camadas, uma por peça equipada (código em `js/visual.js`):

`asas → corpo → botas → calcas → peito → luvas → elmo → mao2 (escudo) → arma`

Cada peça tem **5 visuais**, um por faixa de nível do item (tier 0 a 4):

| Tier | Nível do item | Conjunto |
|---|---|---|
| 0 | 1–19 | Andarilho (couro e lona) |
| 1 | 20–39 | Muralha (ferro enferrujado) |
| 2 | 40–59 | Sentinela (aço e tabardo vermelho) |
| 3 | 60–79 | Brasa e Cera (elmo de vela, ombreiras grandes) |
| 4 | 80+ | Vigília do Ocaso (obsidiana e ouro, chifres) |

- **Refino:** +2 dá um contorno claro, +3 âmbar, +4 brasa com faíscas, +5 chama fria azul.
- **Conjunto:** as 5 peças de armadura (elmo, peito, calças, luvas, botas) da mesma faixa ganham um selo no chão. Todas com +3 ou mais ganham aura.
- **Asas:** 3 tiers prontos (`cinza`, `brasa`, `sol`). Ainda não caem no jogo, só dá pra ver na prévia da aba Herói.

### Trocar por PNG (arte de IA)

Salve PNGs **32x32**, fundo transparente, herói virado pra **direita**, pés na linha **y = 30**:

```
assets/sprites/heroi/vigia/corpo.png        (corpo sem nada)
assets/sprites/heroi/vigia/<camada>-<tier>.png   ex.: elmo-2.png, arma-4.png
assets/sprites/heroi/asas-<cinza|brasa|sol>.png
```

Se o arquivo existir, o jogo usa ele; se não, usa o desenho provisório. Os desenhos atuais estão exportados em `assets/sprites/heroi/_exemplos/` pra servir de molde (posição de cabeça, mãos e pés). Dá pra trocar uma peça só, sem mexer nas outras.

Pra outra classe: crie a pasta `assets/sprites/heroi/<classe>/` e uma entrada em `VISUAL_CLASSES` no `js/visual.js`.

## Rodar

É um site estático, sem build: abra `index.html` ou publique a pasta como está (Vercel, Netlify, GitHub Pages).
