// =====================================================================
// CINZELUME — mundo: mapas em grade, caminhos e desenho dos tiles
// Tudo original: layout, nomes e arte. Visto de cima, pixel art 16x16.
// =====================================================================
'use strict';

const TILE = 16;
const CHAO = 0, ESTRADA = 1, BLOCO = 2;

// Layout de cada mapa. zonas: [índice do monstro no MAPAS, x, y]
const LAYOUTS = {
  cidadela: { nome: 'Cidadela da Última Chama', tema: 'cidadela', w: 30, h: 22, spawn: { x: 14.5, y: 14.5 } },
  campos: { tema: 'campos', w: 46, h: 34, entrada: { x: 2.5, y: 17.5 }, obst: 0.08,
    zonas: [[0, 10, 8], [0, 10, 26], [0, 16, 17], [1, 24, 6], [1, 24, 28], [1, 29, 17], [2, 37, 9], [2, 37, 25], [1, 40, 17]] },
  bosque: { tema: 'bosque', w: 46, h: 34, entrada: { x: 2.5, y: 17.5 }, obst: 0.26,
    zonas: [[0, 9, 9], [0, 11, 25], [0, 18, 16], [1, 25, 8], [1, 26, 25], [1, 31, 16], [2, 39, 8], [2, 40, 26], [1, 41, 17]] },
  catacumbas: { tema: 'catacumbas', w: 46, h: 34, entrada: { x: 2.5, y: 17.5 }, masmorra: true,
    zonas: [[0, 10, 8], [0, 10, 26], [0, 17, 17], [1, 24, 7], [1, 25, 27], [1, 31, 17], [2, 38, 8], [2, 38, 26], [1, 41, 17]] },
  cripta: { nome: 'Cripta do Bispo', tema: 'cripta', w: 18, h: 14, entrada: { x: 9, y: 11.5 }, masmorra: true },
};
const PORTAIS_CIDADE = { campos: { x: 26.5, y: 6.5 }, bosque: { x: 26.5, y: 11.5 }, catacumbas: { x: 26.5, y: 16.5 } };

// RNG com semente: o mesmo mapa sai sempre igual
function rngSemente(seed) {
  let s = 0; for (const c of seed) s = (s * 31 + c.charCodeAt(0)) >>> 0;
  s = s % 2147483646 + 1;
  return () => (s = s * 16807 % 2147483647) / 2147483647;
}

const MUNDOS = {};
function mundo(id) { return MUNDOS[id] || (MUNDOS[id] = gerarMundo(id)); }

function gerarMundo(id) {
  const L = LAYOUTS[id], r = rngSemente(id + '-v1');
  const w = L.w, h = L.h;
  const t = new Uint8Array(w * h).fill(L.masmorra ? BLOCO : CHAO);
  const set = (x, y, v) => { if (x > 0 && y > 0 && x < w - 1 && y < h - 1) t[y * w + x] = v; };
  const get = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? BLOCO : t[y * w + x];
  const deco = [];      // enfeites: {x,y,tipo}
  const rotulos = [];   // textos no mapa
  const portais = [];   // {x,y,para,nome}
  const protegido = new Uint8Array(w * h);
  const prot = (x, y) => { if (x >= 0 && y >= 0 && x < w && y < h) protegido[y * w + x] = 1; };
  const linha = (x0, y0, x1, y1, v, larg = 1) => {
    // caminho em L
    const meio = r() < 0.5;
    const pts = meio ? [[x0, y0, x1, y0], [x1, y0, x1, y1]] : [[x0, y0, x0, y1], [x0, y1, x1, y1]];
    for (const [ax, ay, bx, by] of pts) {
      const dx = Math.sign(bx - ax), dy = Math.sign(by - ay);
      let x = ax, y = ay;
      for (;;) {
        for (let i = 0; i < larg; i++) for (let j = 0; j < larg; j++) { set(x + i, y + j, v); prot(x + i, y + j); }
        if (x === bx && y === by) break;
        x += dx; y += dy;
      }
    }
  };

  if (id === 'cidadela') {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x === 0 || y === 0 || x === w - 1 || y === h - 1) t[y * w + x] = BLOCO;
    const predio = (x0, y0, x1, y1, nome, tipo) => {
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, BLOCO);
      deco.push({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, tipo: 'predio', estilo: tipo });
      rotulos.push({ x: (x0 + x1 + 1) / 2, y: y0 - 0.3, txt: nome });
    };
    predio(3, 3, 8, 7, 'Forja', 'forja');
    predio(12, 2, 17, 6, 'Salão da Chama', 'templo');
    predio(3, 14, 8, 18, 'Mercado', 'mercado');
    // fonte central
    for (let y = 10; y <= 11; y++) for (let x = 13; x <= 14; x++) set(x, y, BLOCO);
    deco.push({ x: 13, y: 10, tipo: 'fonte' });
    // ruas
    for (let x = 1; x < w - 1; x++) { set(x, 12, ESTRADA); set(x, 13, ESTRADA); }
    for (let y = 1; y < h - 1; y++) { set(22, y, ESTRADA); }
    for (const [para, p] of Object.entries(PORTAIS_CIDADE)) {
      for (let x = 22; x <= 26; x++) set(x, Math.floor(p.y), ESTRADA);
      portais.push({ x: p.x, y: p.y, para, nome: MAPAS.find(m => m.id === para).nome });
    }
    deco.push({ x: 10, y: 8, tipo: 'npc', sprite: 'npc-ferreiro', nome: 'Ferreiro' });
    deco.push({ x: 10, y: 16, tipo: 'npc', sprite: 'npc-mercadora', nome: 'Mercadora' });
    deco.push({ x: 18, y: 8, tipo: 'npc', sprite: 'npc-guarda', nome: 'Guarda' });
    for (let i = 0; i < 40; i++) { const x = 1 + Math.floor(r() * (w - 2)), y = 1 + Math.floor(r() * (h - 2)); if (get(x, y) === CHAO) deco.push({ x, y, tipo: r() < 0.5 ? 'barril' : 'tocha' }); }
    return { id, ...L, t, deco, rotulos, portais, zonas: [] };
  }

  // ----- mapas de caça -----
  const ent = L.entrada;
  const ex = Math.floor(ent.x), ey = Math.floor(ent.y);
  const zonas = (L.zonas || []).map(([m, x, y]) => ({ m, x, y }));
  if (id === 'cripta') zonas.push({ m: -1, x: 9, y: 5 });

  if (L.masmorra) {
    const sala = (cx, cy, rx, ry) => { for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) { set(x, y, CHAO); prot(x, y); } };
    if (id === 'cripta') { sala(9, 6, 7, 5); }
    else {
      sala(ex + 1, ey, 2, 2);
      zonas.forEach(z => sala(z.x, z.y, 3 + Math.floor(r() * 2), 2 + Math.floor(r() * 2)));
      let ant = { x: ex, y: ey };
      [...zonas].sort((a, b) => a.x - b.x).forEach(z => { linha(ant.x, ant.y, z.x, z.y, CHAO, 2); ant = z; });
      zonas.forEach(z => linha(ex, ey, z.x, z.y, CHAO, 2));
    }
    // enfeites de masmorra
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      if (get(x, y) !== CHAO) continue;
      const v = r();
      if (get(x, y - 1) === BLOCO && v < 0.18) deco.push({ x, y: y - 1, tipo: 'vela_parede' });
      else if (v < 0.03) deco.push({ x, y, tipo: 'ossos' });
      else if (v < 0.05) deco.push({ x, y, tipo: 'vela' });
    }
    if (id === 'cripta') { deco.push({ x: 8, y: 1, tipo: 'altar' }); for (let y = 2; y < 12; y++) deco.push({ x: 9, y, tipo: 'tapete' }); }
  } else {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x === 0 || y === 0 || x === w - 1 || y === h - 1) t[y * w + x] = BLOCO;
    zonas.forEach(z => { for (let y = z.y - 3; y <= z.y + 3; y++) for (let x = z.x - 3; x <= z.x + 3; x++) prot(x, y); });
    for (let y = ey - 3; y <= ey + 3; y++) for (let x = 1; x <= ex + 4; x++) prot(x, y);
    // estradas da entrada até cada clareira
    zonas.forEach(z => linha(ex, ey, z.x, z.y, ESTRADA, 1));
    // lagos (campos) ou rochas
    const lagos = id === 'campos' ? 3 : 2;
    for (let k = 0; k < lagos; k++) {
      const cx = 6 + Math.floor(r() * (w - 12)), cy = 4 + Math.floor(r() * (h - 8)), rx = 2 + r() * 2.5, ry = 1.5 + r() * 2;
      for (let y = Math.floor(cy - ry); y <= cy + ry; y++) for (let x = Math.floor(cx - rx); x <= cx + rx; x++) {
        if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 && !protegido[y * w + x]) { set(x, y, BLOCO); deco.push({ x, y, tipo: 'agua' }); }
      }
    }
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
      if (get(x, y) !== CHAO) continue;
      const v = r();
      if (!protegido[y * w + x] && v < L.obst) {
        set(x, y, BLOCO);
        deco.push({ x, y, tipo: r() < (id === 'bosque' ? 0.88 : 0.65) ? 'arvore' : 'pedra' });
      } else if (v < L.obst + 0.05) {
        deco.push({ x, y, tipo: id === 'bosque' ? (r() < 0.5 ? 'cogumelo' : 'lanterna') : (r() < 0.6 ? 'flor' : 'cinza') });
      }
    }
    // cercas e espantalhos no campo, perto da entrada
    if (id === 'campos') for (let x = 5; x < 12; x++) if (get(x, ey - 4) === CHAO) deco.push({ x, y: ey - 4, tipo: 'cerca' });
  }
  portais.push({ x: ent.x, y: ent.y, para: 'cidadela', nome: id === 'cripta' ? 'Saída' : 'Cidadela' });
  // garante que dá pra andar entre a entrada e as zonas
  return { id, ...L, t, deco, rotulos, portais, zonas };
}

function andavel(M, x, y) {
  const tx = Math.floor(x), ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= M.w || ty >= M.h) return false;
  return M.t[ty * M.w + tx] !== BLOCO;
}

// Busca em largura 8 direções (sem cortar quina). Retorna pontos (centro dos tiles).
function caminho(M, x0, y0, x1, y1, maxNos = 2500) {
  const w = M.w, sx = Math.floor(x0), sy = Math.floor(y0), gx = Math.floor(x1), gy = Math.floor(y1);
  if (sx === gx && sy === gy) return [];
  const prev = new Int32Array(w * M.h).fill(-1);
  const ini = sy * w + sx; prev[ini] = ini;
  const fila = [ini]; let k = 0, achou = -1, melhor = ini, melhorD = 1e9;
  const D = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
  while (k < fila.length && k < maxNos) {
    const c = fila[k++], cx = c % w, cy = (c - cx) / w;
    const dd = Math.abs(cx - gx) + Math.abs(cy - gy);
    if (dd < melhorD) { melhorD = dd; melhor = c; }
    if (cx === gx && cy === gy) { achou = c; break; }
    for (const [dx, dy] of D) {
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= M.h) continue;
      const n = ny * w + nx;
      if (prev[n] !== -1) continue;
      const alvo = nx === gx && ny === gy;
      if (M.t[n] === BLOCO && !alvo) continue;
      if (dx && dy && (M.t[cy * w + nx] === BLOCO || M.t[ny * w + cx] === BLOCO)) continue;
      prev[n] = c; fila.push(n);
    }
  }
  let c = achou >= 0 ? achou : melhor;
  const pts = [];
  while (c !== ini) { const x = c % w; pts.push({ x: x + 0.5, y: (c - x) / w + 0.5 }); c = prev[c]; }
  return pts.reverse();
}

function pontoLivrePerto(M, cx, cy, raio, rand = Math.random) {
  for (let i = 0; i < 30; i++) {
    const x = cx + (rand() * 2 - 1) * raio, y = cy + (rand() * 2 - 1) * raio;
    if (andavel(M, x, y)) return { x: Math.floor(x) + 0.5, y: Math.floor(y) + 0.5 };
  }
  return { x: Math.floor(cx) + 0.5, y: Math.floor(cy) + 0.5 };
}

// =====================================================================
// Desenho dos tiles (só no navegador)
// =====================================================================
const PALETAS = {
  campos: { chao: ['#4f7d38', '#47732f', '#5a8a3f'], estrada: ['#8d6c45', '#7d5f3c'], bloco: '#2c4a22' },
  bosque: { chao: ['#2e4a2b', '#284226', '#355531'], estrada: ['#5e4a33', '#54422e'], bloco: '#162616' },
  catacumbas: { chao: ['#4b403b', '#443a35', '#524640'], estrada: ['#4b403b', '#443a35'], bloco: '#1e1715', parede: '#3a2e2a' },
  cripta: { chao: ['#3e3236', '#382c30', '#463a3e'], estrada: ['#3e3236'], bloco: '#170f12', parede: '#33252a' },
  cidadela: { chao: ['#77716b', '#6d6761', '#807a73'], estrada: ['#8f877d', '#857d73'], bloco: '#3b3533' },
};

function pintarMundo(M) {
  const cv = document.createElement('canvas');
  cv.width = M.w * TILE; cv.height = M.h * TILE;
  const c = cv.getContext('2d');
  const P = PALETAS[M.tema], r = rngSemente(M.id + '-arte');
  const px = (x, y, w, h, cor) => { c.fillStyle = cor; c.fillRect(x, y, w, h); };
  for (let ty = 0; ty < M.h; ty++) for (let tx = 0; tx < M.w; tx++) {
    const v = M.t[ty * M.w + tx], X = tx * TILE, Y = ty * TILE;
    const base = v === ESTRADA ? P.estrada : P.chao;
    px(X, Y, TILE, TILE, base[Math.floor(r() * base.length)]);
    // textura: pixels soltos
    for (let i = 0; i < 6; i++) px(X + Math.floor(r() * 16), Y + Math.floor(r() * 16), 1 + Math.floor(r() * 2), 1, base[Math.floor(r() * base.length)] === base[0] ? '#0000001f' : '#ffffff14');
    if (M.tema === 'cidadela' || ((M.tema === 'catacumbas' || M.tema === 'cripta') && v !== BLOCO)) {
      // lajotas
      c.fillStyle = '#00000030'; c.fillRect(X, Y + 15, 16, 1); c.fillRect(X + (ty % 2 ? 7 : 15), Y, 1, 16);
    }
    if (v === BLOCO && (M.masmorra || M.tema === 'cidadela')) {
      px(X, Y, TILE, TILE, P.bloco);
      const abaixo = ty + 1 < M.h && M.t[(ty + 1) * M.w + tx] !== BLOCO;
      if (abaixo) { px(X, Y + 6, 16, 10, P.parede || '#4a4240'); c.fillStyle = '#00000040'; for (let k = 0; k < 3; k++) c.fillRect(X + ((k * 6 + ty * 3) % 16), Y + 6 + k * 3, 5, 1); px(X, Y + 6, 16, 1, '#ffffff22'); }
    }
  }
  const ordem = [...M.deco].sort((a, b) => a.y - b.y);
  for (const d of ordem) pintarDeco(c, d, r);
  return cv;
}

function pintarDeco(c, d, r) {
  const X = d.x * TILE, Y = d.y * TILE;
  const px = (x, y, w, h, cor) => { c.fillStyle = cor; c.fillRect(X + x, Y + y, w, h); };
  switch (d.tipo) {
    case 'arvore': {
      const tom = r() < 0.5 ? ['#1f3a1c', '#2d5227', '#3f6b33'] : ['#2a2a1e', '#43432b', '#5a5a3a'];
      px(6, 10, 4, 6, '#4a3020'); px(7, 10, 1, 6, '#5e3d28');
      px(2, 2, 12, 10, tom[0]); px(1, 4, 14, 6, tom[0]); px(3, 1, 10, 9, tom[1]); px(4, 2, 6, 4, tom[2]); px(3, 12, 10, 2, '#00000033');
      break; }
    case 'pedra': px(2, 6, 12, 8, '#3f3d45'); px(3, 5, 9, 7, '#5d5a66'); px(4, 6, 4, 2, '#7a7684'); px(2, 13, 12, 2, '#00000033'); break;
    case 'agua': px(0, 0, 16, 16, '#24507a'); px(2 + Math.floor(r() * 8), 4 + Math.floor(r() * 8), 5, 1, '#4f86b8'); px(1, 0, 14, 1, '#1b3d5e'); break;
    case 'flor': { const cor = ['#e0c341', '#d96a3a', '#c9d6e8'][Math.floor(r() * 3)]; px(4, 9, 1, 1, cor); px(10, 5, 1, 1, cor); px(7, 12, 1, 1, cor); break; }
    case 'cinza': px(3, 6, 8, 5, '#5a5650'); px(5, 7, 4, 3, '#6e6a63'); px(7, 8, 1, 1, '#ff8c1a'); break;
    case 'cerca': px(0, 7, 16, 2, '#6b4a2d'); px(0, 11, 16, 1, '#6b4a2d'); px(2, 5, 2, 9, '#7d5a38'); px(12, 5, 2, 9, '#7d5a38'); break;
    case 'cogumelo': px(6, 9, 2, 4, '#e8ddc8'); px(4, 6, 6, 3, '#9b3a4a'); px(5, 6, 1, 1, '#e8ddc8'); break;
    case 'lanterna': px(7, 3, 1, 4, '#3a2a1a'); px(5, 7, 5, 5, '#2a2018'); px(6, 8, 3, 3, '#ffd34d'); break;
    case 'ossos': px(3, 9, 8, 2, '#d9d2c1'); px(2, 8, 2, 2, '#d9d2c1'); px(10, 10, 2, 2, '#d9d2c1'); px(9, 4, 3, 3, '#cfc6b3'); break;
    case 'vela': px(6, 8, 3, 6, '#efe3bd'); px(7, 6, 1, 2, '#ffb347'); px(4, 13, 7, 1, '#d6c79c'); break;
    case 'vela_parede': px(7, 8, 2, 5, '#efe3bd'); px(7, 6, 2, 2, '#ffb347'); break;
    case 'tapete': px(2, 0, 12, 16, '#5a1a2e'); px(3, 0, 1, 16, '#b8932e'); px(12, 0, 1, 16, '#b8932e'); break;
    case 'altar': px(0, 4, 32, 10, '#2a2024'); px(2, 2, 28, 4, '#4a3a40'); px(6, 0, 2, 4, '#efe3bd'); px(24, 0, 2, 4, '#efe3bd'); px(14, 4, 4, 4, '#ff5a1f'); break;
    case 'barril': px(4, 5, 8, 10, '#6b4423'); px(4, 7, 8, 1, '#3a2614'); px(4, 12, 8, 1, '#3a2614'); px(5, 5, 6, 1, '#8a5a30'); break;
    case 'tocha': px(7, 6, 2, 9, '#4a3020'); px(6, 3, 4, 4, '#ff8c1a'); px(7, 2, 2, 2, '#ffd34d'); break;
    case 'fonte': {
      const W = 32;
      c.fillStyle = '#4a4542'; c.fillRect(X, Y, W, W); c.fillStyle = '#5e5955'; c.fillRect(X + 2, Y + 2, W - 4, W - 4);
      c.fillStyle = '#24507a'; c.fillRect(X + 5, Y + 5, W - 10, W - 10);
      c.fillStyle = '#3b3533'; c.fillRect(X + 13, Y + 11, 6, 10); c.fillStyle = '#ff8c1a'; c.fillRect(X + 14, Y + 8, 4, 4); c.fillStyle = '#ffd34d'; c.fillRect(X + 15, Y + 7, 2, 2);
      break; }
    case 'predio': {
      const W = d.w * TILE, H = d.h * TILE;
      const tel = { forja: '#5a2a1e', templo: '#3a2a4a', mercado: '#2a4a3a' }[d.estilo];
      c.fillStyle = '#00000044'; c.fillRect(X + 4, Y + H - 2, W, 6);
      c.fillStyle = '#5a5049'; c.fillRect(X, Y + H * 0.45, W, H * 0.55);
      c.fillStyle = '#00000025'; for (let k = 0; k < W; k += 8) c.fillRect(X + k, Y + H * 0.45, 1, H * 0.55);
      c.fillStyle = tel; c.fillRect(X - 2, Y, W + 4, H * 0.5);
      c.fillStyle = '#ffffff18'; for (let k = 4; k < H * 0.5; k += 5) c.fillRect(X - 2, Y + k, W + 4, 1);
      c.fillStyle = '#2a1a12'; c.fillRect(X + W / 2 - 7, Y + H - 18, 14, 18);
      c.fillStyle = '#ffb347'; c.fillRect(X + 8, Y + H * 0.6, 8, 6); c.fillRect(X + W - 16, Y + H * 0.6, 8, 6);
      if (d.estilo === 'forja') { c.fillStyle = '#3a3533'; c.fillRect(X + W - 14, Y - 10, 8, 14); c.fillStyle = '#ff8c1a'; c.fillRect(X + W - 13, Y - 12, 6, 3); }
      if (d.estilo === 'templo') { c.fillStyle = '#ffd34d'; c.fillRect(X + W / 2 - 3, Y - 8, 6, 8); }
      break; }
  }
}
