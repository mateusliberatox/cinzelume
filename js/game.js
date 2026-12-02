// =====================================================================
// CINZELUME — protótipo MVP
// Lógica (simulação) separada da tela, pra rodar o progresso offline
// com as mesmas regras do jogo ao vivo.
// =====================================================================
'use strict';

const SAVE_KEY = 'cinzelume_save_v1';
const $ = s => document.querySelector(s);
const fmt = n => {
  n = Math.floor(n);
  if (n >= 1e6) return (n / 1e6).toFixed(1).replace('.', ',') + 'M';
  if (n >= 1e4) return (n / 1e3).toFixed(1).replace('.', ',') + 'k';
  return n.toLocaleString('pt-BR');
};
const pct = (v, d = 0) => (v * 100).toFixed(d).replace('.', ',') + '%';
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------------
// Estado salvo
// ---------------------------------------------------------------------
function novoJogo() {
  const s = {
    v: 1, nivel: 1, xp: 0, pontos: 0,
    attr: { ...CLASSE.base },
    brasas: 0, pedras: 2, pocoes: 5,
    equip: {}, mochila: [], nextId: 1,
    skills: ['meialua', 'brado', 'investida', 'ancora'], // ordem de prioridade
    skillsOff: [],
    mapa: 'campos', chefeVencido: false,
    autoVenda: { comum: false, pior: false },
    taxa: { seg: 0, xp: 0, brasas: 0, abates: 0, mortes: 0 },
    ultimo: Date.now(),
    stats: { abates: 0, mortes: 0, refinos: 0 },
  };
  // Equipamento inicial
  s.equip.arma = criarItem(s, 'arma', 1, 'Comum', 1.0, 'Machado Gasto');
  s.equip.peito = criarItem(s, 'peito', 1, 'Comum', 1.0, 'Gibão Gasto');
  return s;
}
let S;

// ---------------------------------------------------------------------
// Itens
// ---------------------------------------------------------------------
function slotDef(id) { return SLOTS.find(x => x.id === id); }
function slotGrupo(slotId) { const d = slotDef(slotId); return d && d.grupo ? d.grupo : slotId; }
function slotsDoItem(item) { return SLOTS.filter(d => slotGrupo(d.id) === item.slot).map(d => d.id); }
function iconeItem(item) { return SLOTS.find(d => slotGrupo(d.id) === item.slot).icone; }
function tipoItem(item) { return SLOTS.find(d => slotGrupo(d.id) === item.slot).tipo; }

function criarItem(s, slot, nivel, rar, q, nomeFixo) {
  const grupo = slotGrupo(slot);
  const nomes = NOMES_ITENS[grupo];
  const tier = clamp(Math.floor(nivel / 20), 0, nomes.length - 1);
  const item = {
    id: s.nextId++, slot: grupo, nivel, rar, q: q ?? Math.round(rnd(0.85, 1.05) * 100) / 100,
    ref: 0, nome: nomeFixo || nomes[tier], afixos: [],
  };
  const [a, b] = RARIDADES[rar].afixos;
  const nAf = a + Math.floor(Math.random() * (b - a + 1));
  const pool = [...AFIXOS];
  for (let i = 0; i < nAf && pool.length; i++) {
    const af = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
    item.afixos.push({ id: af.id, v: af.valor(nivel) });
  }
  return item;
}

function baseItem(item) {
  const mult = item.q * RARIDADES[item.rar].mult * (1 + REFINO.bonus_por_nivel * item.ref);
  const t = tipoItem(item);
  if (t === 'arma') return { atk: Math.round((CFG.Arma_base + CFG.Arma_por_nivel * item.nivel) * mult) };
  if (t === 'armadura') return { def: Math.round(CFG.Armadura_por_nivel * CLASSE.mult_armadura / 6 * Math.max(1, item.nivel) * mult) };
  return { vida: Math.round((5 + 2 * item.nivel) * mult) };
}
function descBase(item) {
  const b = baseItem(item);
  if (b.atk != null) return `${b.atk} de ataque`;
  if (b.def != null) return `${b.def} de defesa`;
  return `+${b.vida} de vida`;
}
function nomeAfixo(a) { return AFIXOS.find(x => x.id === a.id).fmt(a.v); }
function precoVenda(item) { return Math.round((8 + item.nivel * 3) * RARIDADES[item.rar].venda * (1 + item.ref * 0.5)); }

// ---------------------------------------------------------------------
// Status do herói (fórmulas da aba Crescimento)
// ---------------------------------------------------------------------
function calcStats(s, equip = s.equip) {
  const a = { ...s.attr };
  let atkArma = 5, def = 0, vidaExtra = 0, critExtra = 0, atkPct = 0;
  for (const k in equip) {
    const it = equip[k]; if (!it) continue;
    const b = baseItem(it);
    if (b.atk) atkArma = b.atk;
    if (b.def) def += b.def;
    if (b.vida) vidaExtra += b.vida;
    for (const af of it.afixos) {
      if (af.id === 'For' || af.id === 'Des' || af.id === 'Vig') a[af.id] += af.v;
      else if (af.id === 'vida') vidaExtra += af.v;
      else if (af.id === 'crit') critExtra += af.v / 100;
      else if (af.id === 'atkp') atkPct += af.v / 100;
    }
  }
  const L = s.nivel;
  const vida = CFG.HP_base + CFG.HP_por_nivel * L + CFG.HP_por_vigor * a.Vig + vidaExtra;
  const pa = (atkArma + a.For * CLASSE.peso.For + a.Des * CLASSE.peso.Des + a.Ess * CLASSE.peso.Ess) * (1 + atkPct);
  def += CFG.Def_por_vigor * a.Vig;
  const crit = Math.min(CFG.Crit_max, CFG.Crit_base + CFG.Crit_por_des * a.Des + critExtra);
  const aps = Math.min(CFG.APS_max, CFG.APS_base * (1 + CFG.APS_por_des * a.Des));
  const esq = Math.min(CFG.Esq_max, CFG.Esq_por_des * a.Des);
  const red = def / (def + CFG.K_def * L);
  // DPS estimado igual à planilha
  let skU = 0, skA = 0;
  for (const sk of SKILLS) {
    if (sk.nivel > L || !sk.dano || !skillAtiva(s, sk.id)) continue;
    skU += sk.dano / sk.recarga; skA += sk.dano * sk.alvos / sk.recarga;
  }
  skU += FURIA.dano / 12; skA += FURIA.dano * FURIA.alvos / 12;
  const critF = 1 + crit * (CFG.Crit_mult - 1);
  return { attr: a, vida: Math.round(vida), pa, def, crit, aps, esq, red,
    dpsU: pa * (aps + skU) * critF, dpsA: pa * (aps + skA) * critF };
}
function skillAtiva(s, id) {
  const i = s.skills.indexOf(id);
  return i >= 0 && i < MAX_SKILLS_EQUIPADAS && !s.skillsOff.includes(id);
}
function xpProx(n) { return Math.round(CFG.XP_base * Math.pow(n, CFG.XP_exp)); }

// ---------------------------------------------------------------------
// Save
// ---------------------------------------------------------------------
function salvar() {
  S.ultimo = Date.now();
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {}
}
function carregar() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) { const s = JSON.parse(raw); if (s && s.v === 1) return s; }
  } catch (e) {}
  return null;
}
function exportar() { return btoa(unescape(encodeURIComponent(JSON.stringify(S)))); }
function importar(txt) {
  const s = JSON.parse(decodeURIComponent(escape(atob(txt.trim()))));
  if (!s || s.v !== 1 || !s.attr) throw new Error('inválido');
  S = s; S.ultimo = Date.now(); resetLuta(); salvar(); marcarTudo();
}

// =====================================================================
// TELA
// =====================================================================
const sujo = { heroi: true, inv: true, mapas: true };
function marcar(k) { sujo[k] = true; }
function marcarTudo() { sujo.heroi = sujo.inv = sujo.mapas = true; }
let abaAtual = 'heroi';
let vistoInv = 0;

function toast(txt, c = '') {
  const d = document.createElement('div');
  d.className = 'toast ' + c; d.textContent = txt;
  $('#toasts').appendChild(d);
  setTimeout(() => d.remove(), 2900);
  while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove();
}

function abrirModal(html) { $('#modal-caixa').innerHTML = html; $('#modal').hidden = false; }
function fecharModal() { $('#modal').hidden = true; $('#modal-caixa').innerHTML = ''; }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal') fecharModal(); });

// ---------- palco: mapa visto de cima ----------
const CV = $('#mapa'), CX = CV.getContext('2d');
let baseMundo = null, baseId = null, miniBase = null;
const IMGS = {};
function img(id) { const src = sprite(id); let i = IMGS[id]; if (!i || i._src !== src) { i = new Image(); i.src = src; i._src = src; IMGS[id] = i; } return i; }
let FX = [], DROPS = [];
const cam = { x: 0, y: 0, ok: false };
let escala = 3;

function redimensionar() {
  const dpr = Math.min(3, window.devicePixelRatio || 1);
  const w = CV.clientWidth, h = CV.clientHeight;
  CV.width = Math.round(w * dpr); CV.height = Math.round(h * dpr);
  escala = Math.max(2, Math.round(CV.width / (TILE * 11)));
  CX.imageSmoothingEnabled = false;
}
window.addEventListener('resize', redimensionar);

function nomeMundo() {
  if (R.mundo === 'cidadela') return LAYOUTS.cidadela.nome;
  if (R.mundo === 'cripta') return '⚔ ' + LAYOUTS.cripta.nome;
  return MAPAS.find(m => m.id === R.mundo).nome;
}

function fxTexto(x, y, txt, cor, tam = 7, dur = 0.9) { FX.push({ k: 'txt', x: x + rnd(-0.25, 0.25), y, txt, cor, tam, t: 0, dur }); }
function fxAnim(k, x, y, dur, extra = {}) { FX.push({ k, x, y, t: 0, dur, ...extra }); }
function aviso(txt, ms = 1800) {
  const a = $('#aviso-palco'); a.textContent = txt;
  clearTimeout(aviso._t); aviso._t = setTimeout(() => a.textContent = '', ms);
}

function processarEventos() {
  const lista = EV; EV = [];
  let danos = 0;
  for (const e of lista) {
    switch (e.t) {
      case 'dano': if (danos++ < 16) fxTexto(e.x, e.y - 1, fmt(e.v), e.crit ? '#ffc24d' : '#ffffff', e.crit ? 9 : 7); break;
      case 'morte': fxTexto(e.x, e.y - 1.3, `+${fmt(e.xp)} XP`, '#c9a8ff', 6, 1.1); fxAnim('poeira', e.x, e.y, 0.4); break;
      case 'drop': DROPS.push({ x: e.x, y: e.y, icone: e.icone, cor: e.cor, t: 0 }); break;
      case 'apanha': fxTexto(e.x, e.y - 1.1, '-' + fmt(e.v), '#ff6a5a', 6); break;
      case 'esq': fxTexto(e.x, e.y - 1.2, 'esquivou', '#cfe6f2', 5); break;
      case 'cura': fxTexto(e.x, e.y - 1.4, '+' + fmt(e.v), '#5fd17a', 7); break;
      case 'skill':
        fxTexto(R.h.x, R.h.y - 1.8, e.nome, '#ffe2c7', 5, 1.1);
        if (e.id === 'meialua') fxAnim('arco', R.h.x, R.h.y, 0.3, { face: R.h.face });
        if (e.id === 'ancora') fxAnim('anel', R.h.x, R.h.y, 0.45);
        if (e.id === 'furia') fxAnim('explosao', R.h.x, R.h.y, 0.5);
        if (e.id === 'investida') fxAnim('risco', R.h.x, R.h.y, 0.25, { face: R.h.face });
        break;
      case 'nivel':
        toast(`Subiu pro nível ${S.nivel}! +${CLASSE.pontos_por_nivel} pontos pra distribuir`, 'ouro');
        fxTexto(R.h.x, R.h.y - 2, 'NÍVEL ' + S.nivel, '#ffd34d', 10, 1.5); fxAnim('coluna', R.h.x, R.h.y, 1, { cor: '#ffd34d' }); break;
      case 'morreu':
        aviso('Você caiu... voltando à Cidadela', 3000);
        toast(`O Vigia caiu. Perdeu ${fmt(e.perda)} XP. Esse mapa tá pesado?`, 'ruim'); break;
      case 'teleporte': fxAnim('coluna', R.h.x, R.h.y, 0.7, { cor: '#b48cff' }); break;
      case 'mundo': cam.ok = false; DROPS = []; FX = FX.filter(f => f.k === 'coluna'); aviso(nomeMundo(), 1600); marcar('mapas'); break;
      case 'aviso': aviso(e.txt, 2200); break;
      case 'toast': toast(e.txt, e.c); break;
      case 'chefe':
        aviso('Bispo de Cera derrotado!', 3500);
        abrirModal(`<h3>🏆 Você venceu o Bispo de Cera!</h3>
          <p class="resumo">${e.primeira ? 'Esse é o <b>fim do protótipo</b>: você zerou o MVP do Cinzelume.' : 'O Bispo caiu de novo.'}<br>
          Recompensas: <b>3 itens Marcados</b>, <b>5 Pedras de Têmpera</b>, Brasas e muito XP.<br>
          Ele pode ser desafiado de novo quando quiser.</p>
          <div class="botoes"><button class="btn prim" onclick="fecharModal()">Continuar caçando</button></div>`);
        break;
    }
  }
}

function desenharPalco(dt) {
  if (!CV.width || CV.clientWidth * 1.5 < CV.width / 3) redimensionar();
  const M = R.M, W = CV.width, H = CV.height, T = TILE * escala, c = CX;
  if (baseId !== R.mundo) { baseMundo = pintarMundo(M); baseId = R.mundo; miniBase = null; }
  const vw = W / T, vh = H / T;
  const alvoX = M.w <= vw ? (M.w - vw) / 2 : clamp(R.h.x - vw / 2, 0, M.w - vw);
  const alvoY = M.h <= vh ? (M.h - vh) / 2 : clamp(R.h.y - vh / 2, 0, M.h - vh);
  if (!cam.ok) { cam.x = alvoX; cam.y = alvoY; cam.ok = true; }
  cam.x += (alvoX - cam.x) * Math.min(1, dt * 6); cam.y += (alvoY - cam.y) * Math.min(1, dt * 6);
  const sx = x => Math.round((x - cam.x) * T), sy = y => Math.round((y - cam.y) * T);
  c.imageSmoothingEnabled = false;
  c.fillStyle = '#0b080d'; c.fillRect(0, 0, W, H);
  c.drawImage(baseMundo, sx(0), sy(0), M.w * T, M.h * T);
  const agora = performance.now() / 1000;

  // portais
  for (const p of M.portais) {
    const X = sx(p.x), Y = sy(p.y), cor = p.para === 'cidadela' ? '#ffb347' : '#b48cff';
    c.save(); c.translate(X, Y);
    c.fillStyle = cor + '33'; c.beginPath(); c.ellipse(0, 0, T * 0.75, T * 0.42, 0, 0, Math.PI * 2); c.fill();
    c.strokeStyle = cor; c.lineWidth = escala; c.beginPath(); c.ellipse(0, 0, T * 0.62, T * 0.34, 0, 0, Math.PI * 2); c.stroke();
    for (let i = 0; i < 6; i++) { const a = agora * 2 + i * Math.PI / 3; c.fillStyle = cor; c.fillRect(Math.cos(a) * T * 0.5 - escala, Math.sin(a) * T * 0.27 - escala - (agora * 20 + i * 7) % (T * 0.8) * 0.4, escala * 2, escala * 2); }
    c.restore();
    rotulo(p.para === 'cidadela' ? '↩ ' + p.nome : p.nome, X, Y - T * 0.75, cor, S.nivel < (MAPAS.find(m => m.id === p.para) || { nivel_min: 0 }).nivel_min);
  }
  for (const r of M.rotulos || []) rotulo(r.txt, sx(r.x), sy(r.y), '#ffe2c7');

  // entidades ordenadas por y
  const ents = [];
  for (const d of M.deco) if (d.tipo === 'npc') ents.push({ k: 'npc', x: d.x + 0.5, y: d.y + 0.5, d });
  for (const m of R.mons) if (m.vida > 0) ents.push({ k: 'mon', x: m.x, y: m.y, m });
  ents.push({ k: 'heroi', x: R.h.x, y: R.h.y });
  ents.sort((a, b) => a.y - b.y);
  for (const e of ents) {
    if (e.k === 'npc') { boneco(e.d.sprite, sx(e.x), sy(e.y), 1, 1, 0, 0, 1); rotulo(e.d.nome, sx(e.x), sy(e.y) - T * 1.15, '#cfe6f2'); continue; }
    if (e.k === 'mon') {
      const m = e.m, tam = m.tipo === 'Chefe' ? 2.4 : m.tipo === 'Elite' ? 1.3 : 1;
      const anda = m.estado !== 'parado' || m.destino ? Math.sin(agora * 10 + m.x) * escala : 0;
      const golpe = (m.golpeT || 0) > 0 ? m.face * escala * 3 : 0;
      if (m.tipo === 'Elite') { c.fillStyle = '#4aa3ff22'; c.beginPath(); c.ellipse(sx(m.x), sy(m.y), T * 0.7, T * 0.3, 0, 0, Math.PI * 2); c.fill(); }
      if (m.tipo === 'Chefe') { c.fillStyle = '#ff5a1f22'; c.beginPath(); c.ellipse(sx(m.x), sy(m.y), T * 1.3, T * 0.5, 0, 0, Math.PI * 2); c.fill(); }
      const viraFera = ['rato-de-brasa', 'lobo-fuligem', 'cervo-espectral'].includes(m.def.id);
      boneco(m.def.id, sx(m.x) + golpe, sy(m.y) + anda * 0.5, tam, viraFera ? -m.face : m.face, m.hitT > 0, m.atord > 0 ? Math.sin(agora * 20) * 0.15 : 0, 1 - (m.nasceu || 0) / 0.6);
      if (m.vida < m.vidaMax || m.estado === 'caca' || m.tipo !== 'Comum') barra(sx(m.x), sy(m.y) - T * tam - escala * 3, T * Math.max(0.9, tam * 0.8), m.vida / m.vidaMax, '#c0392b');
      if (m.tipo !== 'Comum') rotulo(m.def.nome, sx(m.x), sy(m.y) - T * tam - escala * 6, m.tipo === 'Chefe' ? '#ff8c5a' : '#8cc8ff');
      continue;
    }
    // herói
    const h = R.h, morto = R.morto > 0;
    if (R.brado > 0) { c.strokeStyle = '#ffc24d'; c.lineWidth = escala; c.globalAlpha = 0.5 + Math.sin(agora * 8) * 0.2; c.beginPath(); c.ellipse(sx(h.x), sy(h.y) - T * 0.4, T * 0.8, T * 0.8, 0, 0, Math.PI * 2); c.stroke(); c.globalAlpha = 1; }
    const anda = h.andando ? Math.abs(Math.sin(agora * 12)) * escala * 1.5 : Math.sin(agora * 3) * escala * 0.5;
    const golpe = h.golpeT > 0 ? h.face * escala * 4 : 0;
    desenharHeroiVisual(c, montarHeroi(S.equip, S.asasPrevia, CLASSE.visual), sx(h.x) + golpe, sy(h.y) - anda, T * 1.75, h.face, agora, { gira: morto ? 1.4 : 0, alfa: morto ? 0.45 : 1 });
    if (!morto) barra(sx(h.x), sy(h.y) - T * 1.45, T * 0.9, R.vida / R.st.vida, '#5fd17a');
  }

  // drops no chão
  DROPS = DROPS.filter(d => (d.t += dt) < 1.8);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const d of DROPS) {
    const voa = Math.max(0, d.t - 1.1) / 0.7;
    const X = sx(d.x + (R.h.x - d.x) * voa), Y = sy(d.y + (R.h.y - 0.6 - d.y) * voa) - Math.abs(Math.sin(d.t * 5)) * escala * 3 * (1 - voa);
    c.globalAlpha = 1 - voa * 0.8;
    c.fillStyle = d.cor + '66'; c.beginPath(); c.arc(X, Y, T * 0.32, 0, Math.PI * 2); c.fill();
    c.font = `${Math.round(T * 0.45)}px sans-serif`; c.fillText(d.icone, X, Y);
    c.globalAlpha = 1;
  }

  // efeitos
  FX = FX.filter(f => (f.t += dt) < f.dur);
  for (const f of FX) {
    const p = f.t / f.dur, X = sx(f.x), Y = sy(f.y);
    c.globalAlpha = 1 - p;
    if (f.k === 'txt') {
      c.font = `700 ${Math.round(f.tam * escala * 1.4)}px 'Pixelify Sans', sans-serif`;
      c.lineWidth = escala * 1.5; c.strokeStyle = '#000'; c.strokeText(f.txt, X, Y - p * T * 0.9); c.fillStyle = f.cor; c.fillText(f.txt, X, Y - p * T * 0.9);
    } else if (f.k === 'arco') {
      c.strokeStyle = '#ffffff'; c.lineWidth = escala * 2.5; c.beginPath();
      const a0 = f.face > 0 ? -1.2 : Math.PI - 1.2;
      c.arc(X, Y - T * 0.4, T * (1.2 + p), a0 + p * 0.8, a0 + 2.4 * (0.4 + p * 0.6)); c.stroke();
    } else if (f.k === 'anel') {
      c.strokeStyle = '#9fb8c9'; c.lineWidth = escala * 2; c.beginPath(); c.arc(X, Y - T * 0.3, T * 2.3 * (1 - p), 0, Math.PI * 2); c.stroke();
    } else if (f.k === 'explosao') {
      const g = c.createRadialGradient(X, Y - T * 0.3, 0, X, Y - T * 0.3, T * 2.4 * (0.3 + p));
      g.addColorStop(0, '#ffd34dcc'); g.addColorStop(0.5, '#ff5a1f88'); g.addColorStop(1, '#ff5a1f00');
      c.fillStyle = g; c.beginPath(); c.arc(X, Y - T * 0.3, T * 2.4 * (0.3 + p), 0, Math.PI * 2); c.fill();
    } else if (f.k === 'risco') {
      c.fillStyle = '#ffffff'; c.fillRect(X + (f.face > 0 ? 0 : -T * 1.6), Y - T * 0.5, T * 1.6, escala * 2);
    } else if (f.k === 'poeira') {
      c.fillStyle = '#d9d2c1'; for (let i = 0; i < 6; i++) { const a = i * 1.05; c.fillRect(X + Math.cos(a) * T * 0.6 * p, Y - T * 0.3 + Math.sin(a) * T * 0.4 * p, escala * 2, escala * 2); }
    } else if (f.k === 'coluna') {
      c.fillStyle = f.cor; c.globalAlpha = 0.5 * (1 - p); c.fillRect(X - T * 0.35, 0, T * 0.7, Y);
    }
    c.globalAlpha = 1;
  }
  miniMapa();

  function boneco(id, X, Y, tam, face, flash, gira, alfa) {
    const im = img(id); if (!im.complete) return;
    const L = T * tam;
    c.save(); c.globalAlpha = alfa;
    c.fillStyle = '#00000055'; c.beginPath(); c.ellipse(X, Y, L * 0.32, L * 0.12, 0, 0, Math.PI * 2); c.fill();
    c.translate(X, Y); if (gira) c.rotate(gira); c.scale(face < 0 ? -1 : 1, 1);
    c.drawImage(im, -L / 2, -L + L * 0.06, L, L);
    if (flash) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.6; c.drawImage(im, -L / 2, -L + L * 0.06, L, L); }
    c.restore();
  }
  function barra(X, Y, L, f, cor) {
    c.fillStyle = '#000000aa'; c.fillRect(X - L / 2 - escala, Y - escala, L + escala * 2, escala * 3);
    c.fillStyle = cor; c.fillRect(X - L / 2, Y, L * clamp(f, 0, 1), escala);
  }
  function rotulo(txt, X, Y, cor, bloq) {
    c.font = `600 ${Math.round(escala * 6.5)}px 'Pixelify Sans', sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    const t = bloq ? '🔒 ' + txt : txt;
    const w = c.measureText(t).width;
    c.fillStyle = '#000000aa'; c.fillRect(X - w / 2 - escala * 2, Y - escala * 5, w + escala * 4, escala * 10);
    c.fillStyle = cor; c.fillText(t, X, Y);
  }
  function miniMapa() {
    const mw = Math.round(W * 0.24), mh = Math.round(mw * M.h / M.w), x0 = W - mw - escala * 3, y0 = escala * 3;
    c.globalAlpha = 0.85; c.fillStyle = '#000'; c.fillRect(x0 - escala, y0 - escala, mw + escala * 2, mh + escala * 2);
    c.drawImage(baseMundo, x0, y0, mw, mh); c.globalAlpha = 1;
    const k = mw / M.w, ponto = (x, y, cor, r) => { c.fillStyle = cor; c.fillRect(x0 + x * k - r / 2, y0 + y * k - r / 2, r, r); };
    for (const p of M.portais) ponto(p.x, p.y, '#b48cff', escala * 3);
    for (const m of R.mons) if (m.vida > 0) ponto(m.x, m.y, m.tipo === 'Comum' ? '#ff5a5a' : m.tipo === 'Elite' ? '#4aa3ff' : '#ff8c1a', escala * 2);
    ponto(R.h.x, R.h.y, '#ffffff', escala * 3);
    c.strokeStyle = '#ffffff66'; c.lineWidth = 1; c.strokeRect(x0 + cam.x * k, y0 + cam.y * k, (W / T) * k, (H / T) * k);
  }
}

function desenharBarras() {
  const st = R.st;
  const vida = Math.max(0, R.vida);
  $('#b-vida').style.width = clamp(vida / st.vida, 0, 1) * 100 + '%';
  $('#t-vida').textContent = R.morto > 0 ? `Voltando em ${Math.ceil(R.morto)} s` : `Vida ${fmt(vida)} / ${fmt(st.vida)}`;
  $('#b-furia').style.width = clamp(R.furia, 0, 100) + '%';
  $('#b-furia').classList.toggle('cheia', R.furia > 85);
  $('#t-furia').textContent = `Fúria ${Math.floor(R.furia)}%`;
  const need = xpProx(S.nivel);
  $('#b-xp').style.width = (S.nivel >= CFG.Nivel_max ? 100 : clamp(S.xp / need, 0, 1) * 100) + '%';
  $('#t-xp').textContent = S.nivel >= CFG.Nivel_max ? 'Nível máximo do protótipo' : `XP ${fmt(S.xp)} / ${fmt(need)} (${pct(S.xp / need, 1)})`;
  $('#hud-nivel').textContent = `Nv ${S.nivel} · ${CLASSE.nome}`;
  $('#hud-mapa').textContent = nomeMundo() + (R.modo === 'cidade' ? ` · indo pro portal de ${mapaAtual().nome}` : '');
  $('#hud-brasas').textContent = fmt(S.brasas);
  $('#hud-pedras').textContent = fmt(S.pedras);
  $('#hud-pocoes').textContent = fmt(S.pocoes);
  const ct = $('#chefe-timer');
  ct.hidden = R.modo !== 'chefe';
  if (R.modo === 'chefe') ct.textContent = `⏳ ${Math.ceil(R.chefeT)} s`;
  // recargas
  const cds = S.skills.slice(0, MAX_SKILLS_EQUIPADAS).map(id => SKILLS.find(k => k.id === id))
    .filter(sk => sk.nivel <= S.nivel && !S.skillsOff.includes(sk.id));
  const html = cds.map(sk => {
    const cd = R.cds[sk.id] || 0;
    return `<div class="cd ${cd <= 0 ? 'pronta' : ''}">${sk.nome}<i style="width:${(1 - cd / sk.recarga) * 100}%"></i></div>`;
  }).join('');
  if ($('#cds').innerHTML !== html) $('#cds').innerHTML = html;
  // badges
  const bp = $('#badge-pontos'); bp.hidden = S.pontos <= 0; bp.textContent = S.pontos;
  const novos = S.mochila.length - vistoInv;
  const bi = $('#badge-inv'); bi.hidden = !(novos > 0 && abaAtual !== 'inv'); bi.textContent = novos;
}


// ---------- aba Herói ----------
const NOMES_ATTR = { For: ['Força', 'Ataque físico'], Des: ['Destreza', 'Velocidade, crítico e esquiva'],
  Vig: ['Vigor', 'Vida e defesa'], Ess: ['Essência', 'Magia (o Vigia quase não usa)'] };
function renderHeroi() {
  const st = calcStats(S);
  const attrs = ['For', 'Des', 'Vig', 'Ess'].map(k => {
    const bonus = st.attr[k] - S.attr[k];
    return `<div class="attr"><div class="nome"><b>${NOMES_ATTR[k][0]}</b><small>${NOMES_ATTR[k][1]}</small></div>
      <div class="val">${S.attr[k]}${bonus ? ` <small>+${bonus}</small>` : ''}</div>
      <button class="btn" data-add="${k}" data-q="1" ${S.pontos < 1 ? 'disabled' : ''}>+1</button>
      <button class="btn" data-add="${k}" data-q="5" ${S.pontos < 1 ? 'disabled' : ''}>+5</button></div>`;
  }).join('');
  const stat = (n, v) => `<div class="stat"><small>${n}</small><b>${v}</b></div>`;
  const skills = S.skills.map((id, i) => {
    const sk = SKILLS.find(k => k.id === id);
    const bloq = sk.nivel > S.nivel, off = S.skillsOff.includes(id);
    return `<div class="skill ${bloq ? 'bloq' : off ? 'off' : ''}">
      <div class="ord ${off || bloq ? 'vazio' : ''}">${i + 1}</div>
      <div class="info"><b>${sk.nome}</b><small>${bloq ? `Libera no nível ${sk.nivel}` : sk.desc + ` Recarga ${sk.recarga} s.`}</small></div>
      <div class="acoes">
        <button class="btn" data-sk-up="${i}" ${i === 0 ? 'disabled' : ''}>▲</button>
        <button class="btn" data-sk-off="${id}" ${bloq ? 'disabled' : ''}>${off ? 'Ligar' : 'Tirar'}</button>
      </div></div>`;
  }).join('');
  const V = montarHeroi(S.equip, S.asasPrevia, CLASSE.visual);
  const nomeSet = V.setTier >= 0 ? `Conjunto ${SETS_VISUAIS[V.setTier]} completo` : V.nomeSet ? `Visual ${V.nomeSet} · ${V.pecasSet}/5 peças` : 'Sem armadura';
  const asasBt = [['', 'Nenhuma'], ...Object.entries(ASAS).map(([k, a]) => [k, a.nome.replace('Asas ', '').replace(/^d[eo] /, '')])]
    .map(([k, n]) => `<button class="btn ${(S.asasPrevia || '') === k ? 'prim' : ''}" data-asas="${k}">${n}</button>`).join('');
  $('#aba-heroi').innerHTML = `
    <div class="card retrato">
      <canvas id="retrato" width="192" height="192"></canvas>
      <div class="retrato-info">
        <b>${CLASSE.nome}</b>
        <span>${nomeSet}</span>
        <small>Cada peça muda o visual. Refino brilha: +3 âmbar, +4 brasa, +5 chama fria.${V.setTier >= 0 ? '' : ' 5 peças da mesma faixa ganham o selo do conjunto.'}</small>
        <div class="asas-prev"><small>Prévia das asas (ainda não dá pra ganhar):</small><div>${asasBt}</div></div>
      </div>
    </div>
    <div class="card">
      <div class="pontos"><span>Pontos pra distribuir: <b>${S.pontos}</b></span>
        <button class="btn prim" id="auto" ${S.pontos < 1 ? 'disabled' : ''}>Auto</button></div>
      ${attrs}
      <p class="dica">Auto distribui no perfil do Vigia: 50% Força, 10% Destreza, 40% Vigor.</p>
    </div>
    <h3>Status</h3>
    <div class="stats">
      ${stat('Vida', fmt(st.vida))}${stat('Poder de ataque', fmt(st.pa))}
      ${stat('Defesa', fmt(st.def) + ` <small style="font-size:12px;color:var(--txt3)">(${pct(st.red)} de redução)</small>`)}
      ${stat('Crítico', pct(st.crit, 1))}
      ${stat('Ataques por s', st.aps.toFixed(2).replace('.', ','))}${stat('Esquiva', pct(st.esq, 1))}
      ${stat('DPS alvo único', fmt(st.dpsU))}${stat('DPS em área', fmt(st.dpsA))}
    </div>
    <h3>Skills (ordem de uso)</h3>
    <p class="dica">O Vigia usa as skills de cima pra baixo assim que a recarga volta. A Fúria é passiva e está sempre ligada.</p>
    ${skills}
    <h3>Poções</h3>
    <div class="card linha entre"><span>🧪 ${S.pocoes} poções<br><small class="dica">Usa sozinho abaixo de 30% de vida</small></span>
      <button class="btn prim" id="comprar-pocao" ${S.brasas < POCAO_PRECO(S.nivel) ? 'disabled' : ''}>Comprar 1 · 🔥 ${fmt(POCAO_PRECO(S.nivel))}</button></div>
    <h3>Jogo salvo</h3>
    <p class="dica">Salva sozinho neste navegador. Pra levar pra outro aparelho, exporte e importe o código.</p>
    <div class="botoes"><button class="btn" id="exportar">Exportar</button><button class="btn" id="importar">Importar</button>
      <button class="btn perigo" id="apagar">Recomeçar</button></div>
    <p class="dica" style="margin-top:14px">Abates: ${fmt(S.stats.abates)} · Mortes: ${fmt(S.stats.mortes)} · Refinos: ${fmt(S.stats.refinos)}${S.chefeVencido ? ' · 🏆 Bispo de Cera vencido' : ''}</p>`;
}
function desenharRetrato(t) {
  const cv = document.getElementById('retrato'); if (!cv) return;
  const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
  g.clearRect(0, 0, cv.width, cv.height);
  desenharHeroiVisual(g, montarHeroi(S.equip, S.asasPrevia, CLASSE.visual), cv.width / 2, cv.height - 14, cv.width * 0.9, 1, t);
}
$('#aba-heroi').addEventListener('click', e => {
  const ba = e.target.closest('[data-asas]');
  if (ba) { S.asasPrevia = ba.dataset.asas || null; marcar('heroi'); salvar(); return; }
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.add) {
    const q = Math.min(S.pontos, +b.dataset.q); S.attr[b.dataset.add] += q; S.pontos -= q; R.st = calcStats(S);
  } else if (b.id === 'auto') {
    const p = S.pontos; let usado = 0;
    for (const k of ['For', 'Des', 'Vig']) { const q = Math.floor(p * CLASSE.auto[k]); S.attr[k] += q; usado += q; }
    S.attr.For += p - usado; S.pontos = 0; R.st = calcStats(S);
  } else if (b.dataset.skUp) {
    const i = +b.dataset.skUp; [S.skills[i - 1], S.skills[i]] = [S.skills[i], S.skills[i - 1]];
  } else if (b.dataset.skOff) {
    const id = b.dataset.skOff; S.skillsOff = S.skillsOff.includes(id) ? S.skillsOff.filter(x => x !== id) : [...S.skillsOff, id];
  } else if (b.id === 'comprar-pocao') {
    const p = POCAO_PRECO(S.nivel); if (S.brasas >= p) { S.brasas -= p; S.pocoes++; }
  } else if (b.id === 'exportar') {
    salvar();
    abrirModal(`<h3>Exportar jogo</h3><p class="dica">Copie esse código e guarde. No outro aparelho, use Importar.</p>
      <textarea readonly id="cod">${exportar()}</textarea>
      <div class="botoes"><button class="btn prim" id="copiar">Copiar</button><button class="btn" onclick="fecharModal()">Fechar</button></div>`);
    $('#copiar').onclick = () => { const t = $('#cod'); t.select(); try { navigator.clipboard.writeText(t.value); } catch (x) { document.execCommand('copy'); } toast('Código copiado!'); };
    return;
  } else if (b.id === 'importar') {
    abrirModal(`<h3>Importar jogo</h3><p class="dica">Cole o código exportado. Isso substitui o progresso atual.</p>
      <textarea id="cod"></textarea>
      <div class="botoes"><button class="btn prim" id="ok-imp">Importar</button><button class="btn" onclick="fecharModal()">Cancelar</button></div>`);
    $('#ok-imp').onclick = () => { try { importar($('#cod').value); fecharModal(); toast('Jogo importado!', 'ouro'); } catch (x) { toast('Código inválido.', 'ruim'); } };
    return;
  } else if (b.id === 'apagar') {
    abrirModal(`<h3>Recomeçar do zero?</h3><p class="resumo">Isso apaga o herói, os itens e as Brasas deste navegador. Não dá pra desfazer.</p>
      <div class="botoes"><button class="btn perigo" id="ok-apagar">Apagar e recomeçar</button><button class="btn" onclick="fecharModal()">Cancelar</button></div>`);
    $('#ok-apagar').onclick = () => { S = novoJogo(); resetLuta(); salvar(); marcarTudo(); fecharModal(); toast('Novo Vigia criado.'); };
    return;
  }
  marcar('heroi'); salvar();
});

// ---------- aba Inventário ----------
function poderCom(equip) {
  const st = calcStats(S, equip);
  return { dps: st.dpsA, ehp: st.vida / (1 - st.red) };
}
function comparar(item) {
  // compara com o pior item equipado no(s) slot(s) que ele usa
  const slots = slotsDoItem(item);
  let melhor = null;
  for (const sl of slots) {
    const eq = { ...S.equip, [sl]: item };
    const p = poderCom(eq);
    if (!melhor || p.dps + p.ehp * 0.2 > melhor.p.dps + melhor.p.ehp * 0.2) melhor = { sl, p };
  }
  const atual = poderCom(S.equip);
  return { slot: melhor.sl, dps: melhor.p.dps - atual.dps, ehp: melhor.p.ehp - atual.ehp };
}
function ehMelhor(item) { const c = comparar(item); return c.dps + c.ehp * 0.2 > 0.5; }
function setaItem(item) {
  const c = comparar(item), v = c.dps + c.ehp * 0.2;
  if (v > 0.5) return '<span class="seta up">▲</span>';
  if (v < -0.5) return '<span class="seta down">▼</span>';
  return '';
}
function slotHTML(item, attrs = '', vazioIcone = '') {
  if (!item) return `<button class="slot vazio" ${attrs}>${vazioIcone}</button>`;
  return `<button class="slot r-${item.rar}" ${attrs}>${iconeItem(item)}${item.ref ? `<span class="ref">+${item.ref}</span>` : ''}<span class="nv">nv${item.nivel}</span></button>`;
}
function renderInv() {
  vistoInv = S.mochila.length;
  const equip = SLOTS.map(d => slotHTML(S.equip[d.id], `data-eq="${d.id}"`, d.icone)).join('');
  const ord = [...S.mochila].sort((a, b) => (b.rar === 'Marcado') - (a.rar === 'Marcado') || b.nivel - a.nivel);
  const bag = ord.map(it => slotHTML(it, `data-bag="${it.id}"`).replace('</button>', setaItem(it) + '</button>')).join('');
  const comuns = S.mochila.filter(i => i.rar === 'Comum');
  $('#aba-inv').innerHTML = `
    <h3>Equipado</h3>
    <div class="equip">${equip}</div>
    <p class="dica">Toque num item pra ver, refinar ou trocar. 🪨 ${S.pedras} Pedras de Têmpera.</p>
    <div class="linha entre"><h3>Mochila (${S.mochila.length}/${CFG.Mochila_max})</h3>
      <button class="btn" id="vender-comuns" ${comuns.length ? '' : 'disabled'}>Vender Comuns (${comuns.length})</button></div>
    ${S.mochila.length ? `<div class="mochila">${bag}</div>` : '<p class="dica">Vazia. Os drops caem aqui. ▲ verde = melhor que o equipado.</p>'}
    <h3>Auto-venda</h3>
    <label class="toggle"><input type="checkbox" id="av-comum" ${S.autoVenda.comum ? 'checked' : ''}> Vender itens Comuns assim que caem</label>
    <label class="toggle"><input type="checkbox" id="av-pior" ${S.autoVenda.pior ? 'checked' : ''}> Vender Marcados piores que o equipado</label>`;
}
$('#aba-inv').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.eq) { const it = S.equip[b.dataset.eq]; if (it) abrirItem(it, b.dataset.eq); }
  else if (b.dataset.bag) { const it = S.mochila.find(i => i.id === +b.dataset.bag); if (it) abrirItem(it, null); }
  else if (b.id === 'vender-comuns') {
    let total = 0; S.mochila = S.mochila.filter(i => { if (i.rar === 'Comum') { total += precoVenda(i); return false; } return true; });
    S.brasas += total; toast(`Vendeu os Comuns por 🔥 ${fmt(total)}`); marcar('inv'); salvar();
  }
});
$('#aba-inv').addEventListener('change', e => {
  if (e.target.id === 'av-comum') S.autoVenda.comum = e.target.checked;
  if (e.target.id === 'av-pior') S.autoVenda.pior = e.target.checked;
  salvar();
});

function linhaCmp(nome, v) {
  const cls = v > 0.5 ? 'up' : v < -0.5 ? 'down' : 'igual';
  const s = v > 0.5 ? '▲ +' : v < -0.5 ? '▼ ' : '';
  return `<span>${nome}</span><span class="${cls}">${s}${fmt(Math.abs(v)) === '0' ? '=' : (v < 0 ? '-' : '') + fmt(Math.abs(v))}</span><span></span>`;
}
function abrirItem(item, slotEquipado) {
  const r = RARIDADES[item.rar];
  const af = item.afixos.map(a => `<div class="afixo">${nomeAfixo(a)}</div>`).join('');
  let cmp = '';
  if (!slotEquipado) {
    const c = comparar(item);
    const atual = S.equip[c.slot];
    cmp = `<div class="dica">Comparando com: ${atual ? `${atual.nome}${atual.ref ? ' +' + atual.ref : ''}` : 'slot vazio'}</div>
      <div class="cmp">${linhaCmp('DPS em área', c.dps)}${linhaCmp('Vida efetiva', c.ehp)}</div>`;
  }
  const podeRef = item.ref < REFINO.max;
  const alvo = item.ref + 1;
  const custo = podeRef ? REFINO.custo_brasas(item, alvo) : 0;
  const chance = podeRef ? REFINO.chance[item.ref] : 0;
  abrirModal(`
    <div class="item-topo">${slotHTML(item)}<div><b style="color:${r.cor}">${item.nome}${item.ref ? ' +' + item.ref : ''}</b>
      <small>${item.rar} · nível ${item.nivel} · ${slotDef(slotsDoItem(item)[0]).nome}</small></div></div>
    <div>${descBase(item)}</div>${af}
    ${cmp}
    <div class="botoes">
      ${slotEquipado ? '' : `<button class="btn verde" id="i-equipar">Equipar</button>`}
      ${slotEquipado ? `<button class="btn" id="i-tirar">Tirar</button>` : `<button class="btn" id="i-vender">Vender · 🔥 ${fmt(precoVenda(item))}</button>`}
    </div>
    <h3>Forja · refino</h3>
    ${podeRef ? `<p class="dica">+${item.ref} → +${alvo}: chance de <b>${pct(chance)}</b>. Custa 1 🪨 Pedra de Têmpera + 🔥 ${fmt(custo)}.
      ${chance < 1 ? 'Se falhar, só perde o material (o item não volta de nível).' : ''}</p>
      <div class="botoes"><button class="btn prim" id="i-refinar" ${S.pedras < 1 || S.brasas < custo ? 'disabled' : ''}>Refinar pra +${alvo}</button></div>
      ${S.pedras < 1 ? '<p class="dica">Sem Pedras de Têmpera. Elas caem de monstros (mais de Elites) e do chefe.</p>' : ''}`
    : '<p class="dica">Refino máximo do protótipo (+5).</p>'}
    <div class="botoes"><button class="btn" onclick="fecharModal()">Fechar</button></div>`);
  const eq = $('#i-equipar');
  if (eq) eq.onclick = () => {
    const c = comparar(item);
    const velho = S.equip[c.slot];
    S.equip[c.slot] = item;
    S.mochila = S.mochila.filter(i => i.id !== item.id);
    if (velho) S.mochila.push(velho);
    R.st = calcStats(S); marcar('inv'); marcar('heroi'); salvar(); fecharModal();
    toast(`Equipou ${item.nome}`);
  };
  const vd = $('#i-vender');
  if (vd) vd.onclick = () => {
    S.brasas += precoVenda(item); S.mochila = S.mochila.filter(i => i.id !== item.id);
    marcar('inv'); salvar(); fecharModal(); toast(`Vendeu por 🔥 ${fmt(precoVenda(item))}`);
  };
  const tr = $('#i-tirar');
  if (tr) tr.onclick = () => {
    if (S.mochila.length >= CFG.Mochila_max) return toast('Mochila cheia.', 'ruim');
    delete S.equip[slotEquipado]; S.mochila.push(item); R.st = calcStats(S);
    marcar('inv'); marcar('heroi'); salvar(); fecharModal();
  };
  const rf = $('#i-refinar');
  if (rf) rf.onclick = () => {
    if (S.pedras < 1 || S.brasas < custo) return;
    S.pedras--; S.brasas -= custo; S.stats.refinos++;
    const ok = Math.random() < chance;
    if (ok) { item.ref++; R.st = calcStats(S); }
    marcar('inv'); marcar('heroi'); salvar();
    abrirItem(item, slotEquipado);
    const caixa = $('#modal-caixa');
    caixa.insertAdjacentHTML('afterbegin', `<div class="chance">${ok ? `✨ Sucesso! +${item.ref}` : '💥 Falhou... a pedra se desfez'}</div>`);
    if (ok && item.ref >= 4) toast(`${item.nome} agora é +${item.ref}!`, 'ouro');
  };
}

// ---------- aba Mapas ----------
function renderMapas() {
  const cards = MAPAS.map(m => {
    const bloq = S.nivel < m.nivel_min, atual = S.mapa === m.id;
    const mons = m.monstros.map(x => `<div><img src="${sprite(x.id)}" data-sprite="${x.id}" alt="">${x.nome} <small style="color:var(--txt3)">nv${x.nivel}${x.tipo === 'Elite' ? ' · elite' : ''}</small></div>`).join('');
    return `<div class="mapa ${atual ? 'atual' : ''} ${bloq ? 'bloq' : ''}">
      <div class="faixa" style="background:${m.fundo}"><b>${m.nome}</b><span>Nv ${m.faixa}</span></div>
      <div class="corpo"><div class="mons">${mons}</div>
        ${atual ? `<button class="btn" disabled style="width:100%">${R.mundo === m.id ? 'Caçando aqui' : 'Indo pra lá...'}</button>`
          : bloq ? `<button class="btn" disabled style="width:100%">🔒 Libera no nível ${m.nivel_min}</button>`
          : `<button class="btn prim" data-mapa="${m.id}" style="width:100%">Caçar aqui</button>`}
      </div></div>`;
  }).join('');
  const bloqC = S.nivel < CHEFE.nivel_libera;
  const chefe = `<div class="mapa chefe ${bloqC ? 'bloq' : ''}">
    <div class="faixa"><b>👑 ${CHEFE.nome}</b><span>Chefe · nv ${CHEFE.nivel}</span></div>
    <div class="corpo"><div class="mons"><div><img src="${sprite(CHEFE.id)}" data-sprite="${CHEFE.id}" alt="">Fim das Catacumbas de Vela</div></div>
    <p class="dica">Você tem ${CHEFE.tempo_limite} s pra derrubar. Vencer ele é zerar o protótipo.${S.chefeVencido ? ' 🏆 Já vencido.' : ''}</p>
    ${R.modo === 'chefe' ? '<button class="btn" disabled style="width:100%">Lutando...</button>'
      : bloqC ? `<button class="btn" disabled style="width:100%">🔒 Libera no nível ${CHEFE.nivel_libera}</button>`
      : '<button class="btn prim" id="desafiar" style="width:100%">Desafiar</button>'}
    </div></div>`;
  $('#aba-mapas').innerHTML = `<p class="dica">Escolha onde caçar: o Vigia volta à Cidadela, atravessa o portal e caça sozinho, inclusive com o jogo fechado (até 8 h, rendendo 70%).</p>${cards}${chefe}`;
}
$('#aba-mapas').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.mapa) { irParaMapa(b.dataset.mapa); salvar(); }
  else if (b.id === 'desafiar') { if (R.morto <= 0) iniciarChefe(); }
  marcar('mapas');
});

// ---------- abas ----------
$('#abas').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  abaAtual = b.dataset.aba;
  document.querySelectorAll('#abas button').forEach(x => x.classList.toggle('ativa', x === b));
  document.querySelectorAll('.aba').forEach(x => x.classList.toggle('ativa', x.id === 'aba-' + abaAtual));
  marcar(abaAtual);
});

function renderAbas() {
  if (sujo.heroi && abaAtual === 'heroi') { renderHeroi(); sujo.heroi = false; }
  if (sujo.inv && abaAtual === 'inv') { renderInv(); sujo.inv = false; }
  if (sujo.mapas && abaAtual === 'mapas') { renderMapas(); sujo.mapas = false; }
}

// ---------- offline ----------
function mostrarOffline(r) {
  if (!r) return;
  const h = Math.floor(r.fora / 3600), m = Math.floor((r.fora % 3600) / 60);
  abrirModal(`<h3>🌙 Enquanto você dormia…</h3>
    <p class="dica">Você ficou fora ${h ? h + ' h ' : ''}${m} min. O Vigia caçou em ${mapaAtual().nome} rendendo 70%${r.fora >= CFG.Offline_max_h * 3600 ? ' (limite de 8 h)' : ''}.</p>
    <div class="resumo">
      ${r.niveis ? `⬆️ <b>+${r.niveis} níveis</b> (agora nv ${S.nivel})<br>` : ''}
      ✨ <b>${fmt(r.xp)}</b> de XP<br>
      🔥 <b>${fmt(r.brasas)}</b> Brasas<br>
      ⚔️ <b>${fmt(r.abates)}</b> monstros derrotados<br>
      🎒 <b>${fmt(r.itens)}</b> itens na mochila${r.vendidos ? ` · ${fmt(r.vendidos)} vendidos` : ''}<br>
      ${r.pedras ? `🪨 <b>${fmt(r.pedras)}</b> Pedras de Têmpera<br>` : ''}
      ${r.mortes ? `💀 Caiu <b>${r.mortes}</b> vez(es). Talvez o mapa esteja pesado.<br>` : ''}
    </div>
    <div class="botoes"><button class="btn prim" onclick="fecharModal()">Coletar</button></div>`);
  marcarTudo();
}

// ---------------------------------------------------------------------
// Loop principal
// ---------------------------------------------------------------------
let ultimoTick = performance.now();
let ultimoSave = Date.now(), ultimoDom = 0;
function quadro() {
  const agora = performance.now();
  let dt = (agora - ultimoTick) / 1000;
  ultimoTick = agora;
  if (dt > 5) {
    // aba ficou em segundo plano: conta como offline
    const r = aplicarOffline(dt);
    if (r && r.fora > 60) mostrarOffline(r);
    dt = 0;
  }
  const dtVis = Math.min(dt, 0.1);
  while (dt > 0) { const p = Math.min(dt, 0.1); tick(p); dt -= p; }
  processarEventos();
  desenharPalco(dtVis);
  if (abaAtual === 'heroi') desenharRetrato(agora / 1000);
  if (agora - ultimoDom > 120) { desenharBarras(); renderAbas(); ultimoDom = agora; }
  if (Date.now() - ultimoSave > 5000) { salvar(); ultimoSave = Date.now(); }
  requestAnimationFrame(quadro);
}
// se o requestAnimationFrame parar (aba escondida), a simulação segue pelo relógio ao voltar
function iniciar() {
  redimensionar();
  S = carregar();
  const primeiraVez = !S;
  if (!S) S = novoJogo();
  // compat: garante campos novos
  S.skillsOff = S.skillsOff || []; S.asasPrevia = S.asasPrevia || null; S.stats = S.stats || { abates: 0, mortes: 0, refinos: 0 };
  resetLuta();
  if (!primeiraVez) {
    const fora = (Date.now() - (S.ultimo || Date.now())) / 1000;
    const r = aplicarOffline(fora);
    if (r && fora > 60) mostrarOffline(r);
  } else {
    abrirModal(`<h3>Bem-vindo a Ocaso</h3>
      <p class="resumo">O sol se partiu e o mundo vive num crepúsculo eterno. Você é um <b>Vigia de Ferro</b>, um Portador que carrega uma Brasa no peito.</p>
      <p class="dica">O Vigia sai da Cidadela pelos portais e caça sozinho. Você escolhe o mapa, distribui os pontos de atributo, ordena as skills, equipa e refina os itens. O Vigia continua caçando mesmo com o jogo fechado.</p>
      <div class="botoes"><button class="btn prim" onclick="fecharModal()">Começar a caçada</button></div>`);
  }
  salvar();
  requestAnimationFrame(quadro);
  document.addEventListener('visibilitychange', () => { if (document.hidden) salvar(); });
  window.addEventListener('pagehide', salvar);
}
iniciar();
