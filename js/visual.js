// =====================================================================
// Visual do herói em camadas (paper-doll).
// O boneco é montado peça por peça a partir do que está equipado:
//   asas → corpo → botas → calças → peitoral → luvas → elmo → escudo → arma
// Cada peça tem 5 visuais (tier 0 a 4), um por faixa de nível do item.
//
// Pra trocar por arte de verdade (ex.: gerada por IA), salve PNGs 32x32,
// fundo transparente, herói virado pra DIREITA, pés na linha y=30:
//   assets/sprites/heroi/<classe>/<camada>-<tier>.png
//   ex.: assets/sprites/heroi/vigia/elmo-2.png   (elmo da faixa 40-59)
//        assets/sprites/heroi/vigia/corpo.png     (corpo sem nada)
//        assets/sprites/heroi/asas-brasa.png      (asas, servem pra toda classe)
// Camadas: corpo, botas, calcas, peito, luvas, elmo, mao2 (escudo), arma.
// Se o PNG existir, o jogo usa ele; senão desenha o provisório daqui.
// =====================================================================
const VIS_TAM = 32;
const SEM_PNG = false; // o build de arquivo único troca pra true

// Faixas visuais (mesma divisão dos nomes de item: nível / 20)
const SETS_VISUAIS = ['Andarilho', 'Muralha', 'Sentinela', 'Brasa e Cera', 'Vigília do Ocaso'];
// Cor do brilho por refino (+0 e +1 não brilham)
const BRILHO_REFINO = { 2: '#e8e2d4', 3: '#ffb347', 4: '#ff5a1f', 5: '#7fd4ff' };

// Paleta por classe e tier: m = metal (ou couro no tier 0), t = tecido, d = detalhe, o = olhos/brilho
const VISUAL_CLASSES = {
  vigia: {
    pele: ['#c98b5a', '#e0a878', '#9a6440'], cabelo: '#3a2a20', sub: ['#3b3346', '#4d445a', '#2a2433'], calca: ['#2e2a36', '#3d3848', '#1f1c26'],
    tiers: [
      { m: ['#6b4a2e', '#8a6440', '#4a321e'], t: ['#5c4a2e', '#73603c', '#433620'], d: ['#a08050', '#c0a070', '#806038'], o: null },
      { m: ['#7a7470', '#9a948e', '#55504c'], t: ['#5a3a2a', '#6e4a36', '#3e281c'], d: ['#9a4f2a', '#b86638', '#6e3418'], o: null },
      { m: ['#8a94a6', '#b8c2d2', '#5a6274'], t: ['#8e1b1b', '#b02a2a', '#5e1010'], d: ['#c9ccd4', '#e8eaf0', '#9a9eaa'], o: '#1d1a24' },
      { m: ['#5a4a44', '#7a665c', '#3a2e2a'], t: ['#4a2030', '#5e2a3e', '#321520'], d: ['#ff8c1a', '#ffc24d', '#c25a10'], o: '#ff8c1a', cera: ['#e9dcb0', '#fff3cf', '#b59d5a'] },
      { m: ['#2a2433', '#4a4058', '#17131d'], t: ['#5a1a2e', '#74243c', '#3c101e'], d: ['#e0b14a', '#ffd97a', '#9a7224'], o: '#7fd4ff' },
    ],
  },
  // Outras classes entram aqui com a mesma estrutura (pele, tiers...) e
  // um conjunto de formas em FORMAS[<classe>]. Sem formas próprias, usam as do Vigia.
};

// Asas: 3 tiers. Ainda não dá pra ganhar no jogo (só prévia na aba Herói).
const ASAS = {
  cinza: { nome: 'Asas de Cinza', cores: ['#8a8490', '#a8a2ae', '#5e5866'], ponta: '#c9c3cf' },
  brasa: { nome: 'Asas de Brasa', cores: ['#3a2a2a', '#5a3a30', '#241818'], ponta: '#ff8c1a', brilho: '#ff5a1f' },
  sol: { nome: 'Asas do Sol Partido', cores: ['#e0b14a', '#ffe08a', '#9a7224'], ponta: '#fff3cf', brilho: '#ffd34d' },
};

// ---------- pincel de pixel ----------
function novaCamada() { const cv = document.createElement('canvas'); cv.width = cv.height = VIS_TAM; return cv; }
function pincel(cv) {
  const g = cv.getContext('2d');
  const r = (x, y, w, h, cor) => { g.fillStyle = cor; g.fillRect(x, y, w, h); };
  // bloco com luz em cima/esquerda e sombra embaixo/direita
  const b = (x, y, w, h, p) => {
    r(x, y, w, h, p[0]);
    if (w >= 2 && h >= 2) { r(x, y, w, 1, p[1]); r(x, y, 1, h, p[1]); r(x, y + h - 1, w, 1, p[2]); r(x + w - 1, y + 1, 1, h - 1, p[2]); }
  };
  // espelha no eixo do corpo (x 16)
  const sim = (x, w) => VIS_TAM - x - w;
  const bb = (x, y, w, h, p) => { b(x, y, w, h, p); b(sim(x, w), y, w, h, p); };
  const rr = (x, y, w, h, cor) => { r(x, y, w, h, cor); r(sim(x, w), y, w, h, cor); };
  return { g, r, b, bb, rr, sim };
}

// ---------- formas provisórias do Vigia ----------
const FORMAS = { vigia: {} };
const FV = FORMAS.vigia;

FV.corpo = (P, C) => {
  const { r, b, rr } = P;
  r(13, 8, 6, 2, C.cabelo); r(13, 10, 1, 2, C.cabelo);           // cabelo
  b(14, 9, 5, 5, C.pele); r(14, 9, 5, 1, C.cabelo);               // rosto
  r(15, 11, 1, 1, '#2a1a12'); r(17, 11, 1, 1, '#2a1a12');         // olhos
  r(15, 14, 2, 1, C.pele[2]);                                       // pescoço
  b(12, 14, 8, 7, C.sub);                                           // túnica
  b(10, 15, 2, 4, C.sub); b(20, 15, 2, 4, C.sub);                   // mangas
  rr(10, 19, 2, 4, C.pele[0]);                                      // braços
  r(12, 21, 8, 1, '#3a281c'); r(15, 21, 2, 1, '#a08050');          // cinto
  b(12, 22, 8, 2, C.calca); b(12, 24, 3, 4, C.calca); b(17, 24, 3, 4, C.calca);
  r(12, 28, 3, 2, '#2a2020'); r(17, 28, 3, 2, '#2a2020');           // pés
};

FV.elmo = [
  (P, T) => { const { b, r } = P; b(12, 7, 8, 3, T.m); b(12, 10, 2, 5, T.m); b(18, 10, 2, 5, T.m); r(14, 9, 4, 1, T.m[2]); },
  (P, T) => { const { b, r } = P; b(13, 7, 6, 3, T.m); r(12, 10, 8, 1, T.m[2]); r(16, 10, 1, 3, T.m[0]); r(13, 8, 6, 1, T.d[0]); },
  (P, T) => { const { b, r } = P; b(13, 7, 6, 7, T.m); r(14, 11, 5, 1, T.o); r(16, 12, 1, 2, T.m[2]); r(15, 5, 2, 2, T.t[0]); r(16, 4, 2, 1, T.t[1]); },
  (P, T) => {
    const { b, r } = P; b(12, 7, 8, 7, T.m); r(14, 11, 5, 1, '#120d16'); r(15, 11, 1, 1, T.o); r(17, 11, 1, 1, T.o);
    b(15, 4, 2, 3, T.cera); r(14, 7, 1, 2, T.cera[0]); r(18, 7, 1, 1, T.cera[0]); r(16, 3, 1, 1, '#2a1a12');
    r(15, 2, 2, 1, '#ffb347'); r(16, 1, 1, 1, '#ffd34d');
  },
  (P, T) => {
    const { b, r, rr } = P; b(12, 6, 8, 8, T.m); r(12, 6, 8, 1, T.d[0]); r(16, 6, 1, 5, T.d[1]);
    r(13, 11, 6, 1, '#120d16'); r(15, 11, 1, 1, T.o); r(17, 11, 1, 1, T.o);
    rr(10, 6, 2, 2, T.d[0]); rr(9, 4, 2, 2, T.d[1]); rr(9, 3, 1, 1, T.d[1]); r(12, 13, 8, 1, T.d[2]);
  },
];

FV.peito = [
  (P, T) => { const { b, r } = P; b(12, 14, 8, 7, T.m); r(15, 15, 2, 1, T.d[0]); r(15, 17, 2, 1, T.d[0]); r(15, 19, 2, 1, T.d[0]); b(10, 15, 2, 3, T.m); b(20, 15, 2, 3, T.m); },
  (P, T) => {
    const { b, r, bb } = P; b(12, 14, 8, 7, T.m); for (let y = 16; y < 20; y += 2) r(13, y, 6, 1, T.m[2]);
    r(13, 17, 1, 1, T.d[0]); r(18, 15, 1, 1, T.d[0]); bb(10, 14, 2, 2, T.m); bb(10, 16, 2, 2, T.m);
  },
  (P, T) => { const { b, bb } = P; b(12, 14, 8, 7, T.m); b(14, 15, 4, 8, T.t); bb(9, 13, 3, 3, T.m); bb(10, 16, 2, 2, T.m); },
  (P, T) => {
    const { b, r, rr, bb } = P; b(12, 14, 8, 7, T.m); b(14, 16, 4, 7, T.t); r(12, 14, 8, 1, T.d[2]); r(15, 18, 2, 1, T.d[0]);
    bb(8, 12, 4, 4, T.m); rr(8, 12, 4, 1, T.cera[0]); rr(9, 16, 1, 1, T.cera[0]); rr(11, 16, 1, 1, T.cera[2]); bb(10, 16, 2, 2, T.m);
  },
  (P, T) => {
    const { b, r, rr, bb } = P; b(12, 14, 8, 7, T.m); r(12, 14, 8, 1, T.d[0]); r(12, 20, 8, 1, T.d[2]); b(14, 18, 4, 5, T.t);
    r(15, 15, 2, 2, T.d[1]); r(14, 16, 1, 1, T.d[0]); r(17, 16, 1, 1, T.d[0]); r(16, 17, 1, 1, T.d[2]);
    bb(7, 11, 5, 5, T.m); rr(7, 11, 5, 1, T.d[0]); rr(7, 9, 1, 2, T.d[1]); rr(9, 10, 1, 1, T.d[1]); rr(7, 15, 5, 1, T.d[2]); bb(10, 16, 2, 2, T.m);
  },
];

FV.calcas = [
  (P, T) => { const { b } = P; b(12, 22, 8, 2, T.t); b(12, 24, 3, 4, T.t); b(17, 24, 3, 4, T.t); },
  (P, T) => { const { b, r, rr } = P; b(12, 22, 8, 2, T.m); b(12, 24, 3, 4, T.m); b(17, 24, 3, 4, T.m); rr(13, 25, 1, 1, T.m[1]); r(15, 22, 2, 2, T.t[0]); },
  (P, T) => { const { b, r, rr } = P; b(12, 22, 8, 2, T.m); b(12, 24, 3, 4, T.m); b(17, 24, 3, 4, T.m); rr(12, 25, 3, 1, T.m[1]); r(14, 21, 4, 3, T.t[0]); },
  (P, T) => { const { b, r, rr } = P; b(12, 22, 8, 2, T.m); b(12, 24, 3, 4, T.m); b(17, 24, 3, 4, T.m); rr(13, 25, 1, 1, T.d[0]); r(14, 21, 4, 3, T.t[0]); },
  (P, T) => { const { b, r, rr } = P; b(12, 22, 8, 2, T.m); b(12, 24, 3, 4, T.m); b(17, 24, 3, 4, T.m); r(12, 22, 8, 1, T.d[0]); rr(12, 25, 3, 1, T.d[0]); r(14, 21, 4, 3, T.t[0]); },
];

FV.luvas = [
  (P, T) => { P.bb(10, 19, 2, 4, T.m); },
  (P, T) => { P.bb(10, 19, 2, 4, T.m); P.rr(9, 19, 3, 1, T.m[1]); },
  (P, T) => { P.bb(10, 19, 2, 4, T.m); P.rr(9, 19, 3, 1, T.m[1]); P.rr(10, 22, 2, 1, T.m[2]); },
  (P, T) => { P.bb(10, 19, 2, 4, T.m); P.rr(9, 19, 3, 1, T.m[1]); P.rr(9, 19, 1, 1, T.d[0]); P.rr(10, 22, 2, 1, T.d[2]); },
  (P, T) => { P.bb(10, 19, 2, 4, T.m); P.rr(9, 19, 3, 1, T.d[0]); P.rr(9, 18, 1, 1, T.d[1]); P.rr(10, 22, 2, 1, T.d[0]); },
];

FV.botas = [
  (P, T) => { const { b, r } = P; b(12, 27, 3, 3, T.m); b(17, 27, 3, 3, T.m); r(12, 29, 3, 1, '#2a1a12'); r(17, 29, 3, 1, '#2a1a12'); },
  (P, T) => { const { b, r } = P; b(12, 27, 3, 3, T.m); b(17, 27, 3, 3, T.m); r(15, 28, 1, 2, T.m[2]); r(20, 28, 1, 2, T.m[2]); },
  (P, T) => { const { b, r } = P; b(12, 27, 3, 3, T.m); b(17, 27, 3, 3, T.m); r(12, 27, 3, 1, T.m[1]); r(17, 27, 3, 1, T.m[1]); r(15, 28, 1, 2, T.m[2]); r(20, 28, 1, 2, T.m[2]); },
  (P, T) => { const { b, r } = P; b(12, 26, 3, 4, T.m); b(17, 26, 3, 4, T.m); r(12, 26, 3, 1, T.d[0]); r(17, 26, 3, 1, T.d[0]); r(15, 28, 1, 2, T.m[2]); r(20, 28, 1, 2, T.m[2]); },
  (P, T) => { const { b, r } = P; b(12, 26, 3, 4, T.m); b(17, 26, 3, 4, T.m); r(12, 26, 3, 1, T.d[0]); r(17, 26, 3, 1, T.d[0]); r(15, 28, 1, 2, T.d[0]); r(20, 28, 1, 2, T.d[0]); },
];

FV.mao2 = [
  (P, T) => { const { r } = P; r(8, 17, 3, 1, '#7a5434'); r(7, 18, 5, 3, '#7a5434'); r(8, 21, 3, 1, '#5a3a24'); r(7, 18, 5, 1, '#94683f'); r(9, 19, 1, 1, '#a9adb8'); r(8, 20, 1, 1, '#2a1a12'); },
  (P, T) => { const { b, r } = P; b(6, 16, 5, 8, ['#5a3a24', '#6e4a30', '#3e2818']); r(8, 16, 1, 8, '#3e2818'); r(6, 18, 5, 1, T.m[0]); r(6, 21, 5, 1, T.m[0]); r(6, 22, 2, 2, '#2a1a12'); },
  (P, T) => { const { b } = P; b(5, 14, 6, 11, T.m); b(6, 15, 4, 9, T.t); b(7, 17, 2, 4, T.m); },
  (P, T) => { const { b, r } = P; b(5, 14, 6, 8, T.cera); r(6, 22, 4, 2, T.cera[0]); r(7, 24, 2, 1, T.cera[2]); b(7, 17, 2, 2, T.d); r(5, 22, 1, 2, T.cera[2]); r(10, 22, 1, 1, T.cera[2]); },
  (P, T) => {
    const { b, r } = P; b(4, 13, 7, 9, T.m); r(4, 13, 7, 1, T.d[0]); r(4, 13, 1, 9, T.d[0]); r(10, 13, 1, 9, T.d[2]);
    r(5, 22, 5, 2, T.m[0]); r(6, 24, 3, 1, T.m[0]); r(7, 25, 1, 1, T.d[2]); r(6, 16, 3, 3, T.d[1]); r(7, 15, 1, 5, T.d[0]); r(5, 17, 5, 1, T.d[0]); r(7, 17, 1, 1, T.m[2]);
  },
];

FV.arma = [
  (P, T) => { const { b, r } = P; r(22, 13, 1, 11, '#6b4423'); b(23, 13, 3, 4, ['#8a8a8a', '#a9a9a9', '#5e5e5e']); r(26, 14, 1, 2, '#cfcfcf'); },
  (P, T) => { const { b, r } = P; r(22, 10, 1, 14, '#6b4423'); b(23, 10, 4, 6, T.m); r(27, 11, 1, 4, T.m[1]); r(20, 12, 2, 1, T.m[2]); r(22, 9, 1, 1, T.m[1]); },
  (P, T) => { const { r } = P; r(22, 3, 1, 15, T.m[1]); r(23, 3, 1, 15, T.m[0]); r(22, 2, 1, 1, T.m[1]); r(20, 18, 6, 1, T.m[2]); r(22, 19, 2, 4, '#4a3020'); r(22, 23, 2, 1, T.t[0]); },
  (P, T) => { const { b, r } = P; r(22, 6, 1, 18, '#3a2e2a'); b(23, 7, 4, 6, T.m); b(19, 8, 3, 4, T.m); r(27, 8, 1, 4, T.d[0]); r(19, 8, 1, 4, T.d[2]); r(22, 5, 1, 1, T.d[0]); },
  (P, T) => {
    const { r } = P; r(22, 1, 3, 17, T.m[0]); r(22, 1, 1, 17, T.m[1]); r(23, 2, 1, 15, T.d[1]); r(23, 0, 1, 1, T.m[1]);
    r(19, 18, 9, 1, T.d[0]); r(19, 17, 1, 1, T.d[0]); r(27, 17, 1, 1, T.d[0]); r(23, 19, 1, 4, T.t[0]); r(22, 23, 3, 1, T.d[0]);
  },
];

FORMAS.asas = (P, A) => {
  const { r, sim } = P;
  const par = (x, y, w, h, cor) => { r(x, y, w, h, cor); r(sim(x, w), y, w, h, cor); };
  for (let k = 0; k < 6; k++) {
    const x = 11 - k * 2, top = 10 - k, base = 17 + Math.round(k * 1.4);
    const cor = A.cores[k % 2 ? 0 : 1];
    if (A === ASAS.sol && k % 2) { // penas quebradas, soltas no ar
      par(x - 1, top + 1, 2, base - top - 4, cor); par(x - 1, base - 1, 2, 1, A.ponta); continue;
    }
    par(x - 1, top, 1, base - top, cor); par(x, top + 1, 1, base - top - 1, A.cores[2]); par(x - 1, base - 1, 1, 1, A.ponta);
    if (A === ASAS.cinza && k > 2) par(x - 1, base - 2, 1, 1, '#00000000');
    par(x - 1, top, 2, 1, A.cores[2]);
  }
  if (A.brilho) for (let k = 0; k < 6; k++) par(11 - k * 2 - 1, 10 - k + 1, 1, 3, A.brilho);
};

// ---------- PNGs opcionais ----------
const PNG_CAMADA = {}; // caminho -> Image carregada
let visVersao = 0;
function pngCamada(caminho) {
  if (SEM_PNG) return null;
  if (!(caminho in PNG_CAMADA)) {
    PNG_CAMADA[caminho] = null;
    const im = new Image();
    im.onload = () => { PNG_CAMADA[caminho] = im; visVersao++; };
    im.src = caminho;
  }
  return PNG_CAMADA[caminho];
}

// ---------- montagem ----------
function tierItem(item) {
  if (!item) return -1;
  const nomes = NOMES_ITENS[item.slot] || [];
  const i = nomes.indexOf(item.nome);
  return i >= 0 ? i : Math.max(0, Math.min(4, Math.floor(item.nivel / 20)));
}
const CAMADAS = ['botas', 'calcas', 'peito', 'luvas', 'elmo', 'mao2', 'arma'];
const PECAS_SET = ['elmo', 'peito', 'calcas', 'luvas', 'botas'];

function chaveVisual(equip, asas, classe) {
  return [classe, asas || '-', visVersao, ...CAMADAS.map(s => equip[s] ? `${s}${tierItem(equip[s])}r${equip[s].ref}` : '')].join('|');
}

function desenharCamada(cv, caminho, desenho) {
  const im = pngCamada(caminho);
  if (im) { cv.getContext('2d').drawImage(im, 0, 0, VIS_TAM, VIS_TAM); return; }
  desenho(pincel(cv));
}

function mascara(cv) {
  const d = cv.getContext('2d').getImageData(0, 0, VIS_TAM, VIS_TAM).data, m = new Uint8Array(VIS_TAM * VIS_TAM);
  for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 0 ? 1 : 0;
  return m;
}
function dilatar(m) {
  const o = new Uint8Array(m.length), N = VIS_TAM;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x;
    o[i] = m[i] || (x > 0 && m[i - 1]) || (x < N - 1 && m[i + 1]) || (y > 0 && m[i - N]) || (y < N - 1 && m[i + N]) ? 1 : 0;
  }
  return o;
}

const CACHE_VIS = {};
// Monta o herói: devolve { base, brilho, pontos, set, info }
function montarHeroi(equip, asas, classeId = 'vigia') {
  const chave = chaveVisual(equip, asas, classeId);
  if (CACHE_VIS[chave]) return CACHE_VIS[chave];
  const C = VISUAL_CLASSES[classeId] || VISUAL_CLASSES.vigia;
  const F = FORMAS[classeId] || FORMAS.vigia;
  const dir = `assets/sprites/heroi/${classeId}/`;
  const camadas = []; // {cv, glow}
  if (asas && ASAS[asas]) {
    const cv = novaCamada(); desenharCamada(cv, `assets/sprites/heroi/asas-${asas}.png`, P => FORMAS.asas(P, ASAS[asas]));
    camadas.push({ cv, cor: ASAS[asas].brilho || null });
  }
  { const cv = novaCamada(); desenharCamada(cv, dir + 'corpo.png', P => F.corpo(P, C)); camadas.push({ cv }); }
  for (const s of CAMADAS) {
    const it = equip[s]; if (!it) continue;
    const t = tierItem(it), T = C.tiers[t];
    const cv = novaCamada(); desenharCamada(cv, `${dir}${s}-${t}.png`, P => F[s][t](P, T));
    camadas.push({ cv, cor: BRILHO_REFINO[Math.min(5, it.ref)] || null, ref: it.ref });
  }
  // junta tudo
  const base = novaCamada(), g = base.getContext('2d');
  for (const c of camadas) g.drawImage(c.cv, 0, 0);
  // contorno escuro
  const m = mascara(base), d1 = dilatar(m);
  g.fillStyle = '#120d16';
  for (let i = 0; i < m.length; i++) if (d1[i] && !m[i]) g.fillRect(i % VIS_TAM, (i / VIS_TAM) | 0, 1, 1);
  // brilho de refino: um anel colorido em volta de cada peça refinada
  const brilho = novaCamada(), gb = brilho.getContext('2d'), pontos = [];
  for (const c of camadas) {
    if (!c.cor) continue;
    const mc = mascara(c.cv), a = dilatar(dilatar(mc));
    gb.fillStyle = c.cor;
    for (let i = 0; i < a.length; i++) if (a[i] && !d1[i]) { gb.fillRect(i % VIS_TAM, (i / VIS_TAM) | 0, 1, 1); if (c.ref >= 4 && Math.random() < 0.35) pontos.push([i % VIS_TAM, (i / VIS_TAM) | 0, c.cor]); }
  }
  // conjunto: 5 peças de armadura do mesmo tier
  const tiers = PECAS_SET.map(s => tierItem(equip[s]));
  const setTier = tiers.every(t => t >= 0 && t === tiers[0]) ? tiers[0] : -1;
  const refMin = Math.min(...PECAS_SET.map(s => equip[s] ? equip[s].ref : 0));
  const pecasPorTier = {}; tiers.forEach(t => { if (t >= 0) pecasPorTier[t] = (pecasPorTier[t] || 0) + 1; });
  const tierMaisComum = Object.keys(pecasPorTier).sort((a, b) => pecasPorTier[b] - pecasPorTier[a])[0];
  const r = {
    base, brilho, pontos, setTier, refMin,
    corSet: setTier >= 0 ? C.tiers[setTier].d[1] : null,
    corAura: refMin >= 3 ? BRILHO_REFINO[Math.min(5, refMin)] : null,
    nomeSet: tierMaisComum != null ? SETS_VISUAIS[tierMaisComum] : null,
    pecasSet: tierMaisComum != null ? pecasPorTier[tierMaisComum] : 0,
    temBrilho: camadas.some(c => c.cor),
  };
  CACHE_VIS[chave] = r;
  return r;
}

// Desenha o herói montado num canvas qualquer. (X, Y) = pés; L = tamanho do quadro 32x32 em px.
function desenharHeroiVisual(c, V, X, Y, L, face, t, opc = {}) {
  const p = L / VIS_TAM;
  c.save(); c.globalAlpha = opc.alfa ?? 1;
  // chão: sombra, selo do conjunto e aura de refino
  c.fillStyle = '#00000055'; c.beginPath(); c.ellipse(X, Y, p * 7, p * 2.5, 0, 0, Math.PI * 2); c.fill();
  if (V.corSet) {
    c.strokeStyle = V.corSet; c.lineWidth = Math.max(1, p * 0.7); c.globalAlpha = (opc.alfa ?? 1) * (0.45 + Math.sin(t * 2) * 0.15);
    c.setLineDash([p * 2, p * 1.5]); c.lineDashOffset = -t * p * 6;
    c.beginPath(); c.ellipse(X, Y, p * 10, p * 3.4, 0, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
    c.globalAlpha = opc.alfa ?? 1;
  }
  if (V.corAura) {
    const gr = c.createRadialGradient(X, Y - p * 12, p * 2, X, Y - p * 12, p * 16);
    gr.addColorStop(0, V.corAura + '40'); gr.addColorStop(1, V.corAura + '00');
    c.fillStyle = gr; c.fillRect(X - p * 16, Y - p * 30, p * 32, p * 32);
  }
  c.translate(X, Y); if (opc.gira) c.rotate(opc.gira); c.scale(face < 0 ? -1 : 1, 1);
  const x0 = -16 * p, y0 = -30 * p;
  c.drawImage(V.base, x0, y0, L, L);
  if (opc.flash) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.6; c.drawImage(V.base, x0, y0, L, L); c.globalCompositeOperation = 'source-over'; }
  if (V.temBrilho) {
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = (opc.alfa ?? 1) * (0.55 + Math.sin(t * 4) * 0.3);
    c.drawImage(V.brilho, x0, y0, L, L);
    c.globalCompositeOperation = 'source-over';
  }
  // faíscas subindo das peças +4/+5
  if (V.pontos.length) {
    for (let i = 0; i < 6; i++) {
      const k = Math.floor((t * 3 + i * 7.3) % V.pontos.length), [px, py, cor] = V.pontos[k];
      const sobe = ((t * 0.9 + i * 0.37) % 1);
      c.globalAlpha = (opc.alfa ?? 1) * (1 - sobe); c.fillStyle = cor;
      c.fillRect(x0 + px * p, y0 + (py - sobe * 6) * p, p, p);
    }
  }
  c.restore();
}
