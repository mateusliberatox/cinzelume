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
// Monstros
// ---------------------------------------------------------------------
function criarMonstro(def) {
  const t = TIPOS[def.tipo], n = def.nivel;
  return {
    uid: Math.random().toString(36).slice(2), def, nivel: n, tipo: def.tipo,
    vidaMax: Math.round(CFG.Mon_HP_base * Math.pow(n, CFG.Mon_HP_exp) * t.hp),
    dano: Math.max(1, Math.round(CFG.Mon_Dano_base * Math.pow(n, CFG.Mon_Dano_exp) * t.dano)),
    defesa: Math.round(CFG.Mon_Def_por_nivel * n),
    xp: Math.round(CFG.Mon_XP_base * Math.pow(n, CFG.Mon_XP_exp) * t.xp),
    brasas: Math.round(CFG.Brasa_por_nivel * n * t.brasa),
    atkT: rnd(0.6, 1.6), atord: 0, vida: 0,
  };
}
function mapaAtual() { return MAPAS.find(m => m.id === S.mapa); }

// ---------------------------------------------------------------------
// Simulação de combate (R = estado não salvo da luta)
// ---------------------------------------------------------------------
let R;
let EV = [];          // eventos pra tela
let SILENCIO = false; // true durante o cálculo offline
function ev(e) { if (!SILENCIO) EV.push(e); }

function resetLuta(modo = 'mapa') {
  const st = calcStats(S);
  R = { modo, mons: [], vida: st.vida, furia: 0, cds: {}, brado: 0, atkT: 0.3, morto: 0,
    pausa: 0.8, pocaoCd: 0, chefeT: 0, st, stT: 0 };
}

function novaOnda() {
  const m = mapaAtual();
  const n = CFG.Onda_min + Math.floor(Math.random() * (CFG.Onda_max - CFG.Onda_min + 1));
  const comuns = m.monstros.filter(x => x.tipo === 'Comum');
  const elite = m.monstros.find(x => x.tipo === 'Elite');
  R.mons = [];
  for (let i = 0; i < n; i++) R.mons.push(criarMonstro(pick(comuns)));
  if (Math.random() < 0.25) R.mons[R.mons.length - 1] = criarMonstro(elite);
  R.mons.forEach(x => x.vida = x.vidaMax);
  ev({ t: 'onda' });
}

function iniciarChefe() {
  S.mapa = CHEFE.mapa;
  resetLuta('chefe');
  R.pausa = 0;
  const b = criarMonstro(CHEFE); b.vida = b.vidaMax;
  R.mons = [b];
  R.chefeT = CHEFE.tempo_limite;
  ev({ t: 'onda' });
  ev({ t: 'aviso', txt: 'O Bispo de Cera desperta!' });
}

function acertar(mon, mult, tipoGolpe) {
  if (!mon || mon.vida <= 0) return 0;
  const st = R.st;
  let dano = st.pa * mult * rnd(0.92, 1.08);
  const crit = Math.random() < st.crit;
  if (crit) dano *= CFG.Crit_mult;
  const red = mon.defesa / (mon.defesa + CFG.K_def * S.nivel);
  dano = Math.max(1, Math.round(dano * (1 - red)));
  mon.vida -= dano;
  ev({ t: 'dano', uid: mon.uid, v: dano, crit });
  if (mon.vida <= 0) matar(mon);
  return dano;
}

function vivos() { return R.mons.filter(m => m.vida > 0); }

function usarSkill(sk) {
  const alvos = vivos();
  if (sk.id === 'brado') {
    R.brado = sk.duracao; ev({ t: 'skill', nome: sk.nome }); return;
  }
  if (!alvos.length) return;
  ev({ t: 'skill', nome: sk.nome, id: sk.id });
  for (const m of alvos.slice(0, sk.alvos)) {
    acertar(m, sk.dano);
    if (sk.atordoa && m.vida > 0) { m.atord = sk.atordoa; ev({ t: 'atord', uid: m.uid }); }
  }
}

function matar(mon) {
  S.stats.abates++;
  R.taxaAbates = (R.taxaAbates || 0) + 1;
  ganharXP(mon.xp);
  ganharBrasas(mon.brasas);
  if (R.modo === 'mapa') { S.taxa.abates++; }
  const t = TIPOS[mon.tipo];
  ev({ t: 'morte', uid: mon.uid, xp: mon.xp });
  if (mon.tipo === 'Chefe') return vencerChefe(mon);
  if (Math.random() < t.item) dropItem(mon);
  if (Math.random() < t.pedra) { S.pedras++; ev({ t: 'drop', uid: mon.uid, icone: '🪨', cor: '#c9c9c9' }); }
}

function dropItem(mon, rarForcada) {
  const slot = pick(SLOTS).id;
  const rar = rarForcada || (Math.random() < CHANCE_MARCADO[mon.tipo] ? 'Marcado' : 'Comum');
  const nivel = clamp(Math.round(mon.nivel * rnd(0.85, 1.0)), 1, CFG.Nivel_max);
  const it = criarItem(S, slot, nivel, rar);
  ev({ t: 'drop', uid: mon.uid, icone: iconeItem(it), cor: RARIDADES[rar].cor });
  receberItem(it);
}

function receberItem(it) {
  const pior = S.autoVenda.pior && it.rar === 'Marcado' && !ehMelhor(it);
  if ((S.autoVenda.comum && it.rar === 'Comum') || pior || S.mochila.length >= CFG.Mochila_max) {
    S.brasas += precoVenda(it);
    if (!SILENCIO && S.mochila.length >= CFG.Mochila_max && !S.autoVenda.comum) toast('Mochila cheia: item vendido automaticamente.', 'ruim');
    R.vendidos = (R.vendidos || 0) + 1;
    return false;
  }
  S.mochila.push(it);
  R.novos = (R.novos || 0) + 1;
  marcar('inv');
  return true;
}

function ganharXP(x) {
  if (S.nivel >= CFG.Nivel_max) return;
  S.xp += x;
  if (R.modo === 'mapa') S.taxa.xp += x;
  while (S.nivel < CFG.Nivel_max && S.xp >= xpProx(S.nivel)) {
    S.xp -= xpProx(S.nivel);
    S.nivel++;
    S.pontos += CLASSE.pontos_por_nivel;
    R.st = calcStats(S);
    ev({ t: 'nivel' });
    const nova = SKILLS.find(k => k.nivel === S.nivel);
    if (nova) ev({ t: 'toast', txt: `Skill nova liberada: ${nova.nome}!`, c: 'ouro' });
    const mapa = MAPAS.find(m => m.nivel_min === S.nivel);
    if (mapa) ev({ t: 'toast', txt: `Mapa liberado: ${mapa.nome}!`, c: 'ouro' });
    if (S.nivel === CHEFE.nivel_libera) ev({ t: 'toast', txt: 'O Bispo de Cera pode ser desafiado na aba Mapas!', c: 'ouro' });
    marcar('heroi'); marcar('mapas');
  }
  if (S.nivel >= CFG.Nivel_max) S.xp = 0;
}
function ganharBrasas(b) { S.brasas += b; if (R.modo === 'mapa') S.taxa.brasas += b; }

function vencerChefe(mon) {
  const primeira = !S.chefeVencido;
  S.chefeVencido = true;
  S.pedras += 5;
  for (let i = 0; i < 3; i++) dropItem(mon, 'Marcado');
  ev({ t: 'chefe', primeira });
  R.modo = 'mapa'; R.mons = []; R.pausa = 3; R.chefeT = 0;
  marcar('mapas');
}

function heroiApanha(mon) {
  const st = R.st;
  if (Math.random() < st.esq) { ev({ t: 'esq' }); return; }
  let d = mon.dano * rnd(0.9, 1.1);
  d *= 1 - st.def / (st.def + CFG.K_def * mon.nivel);
  if (R.brado > 0) d *= 1 - SKILLS.find(k => k.id === 'brado').reducao;
  d = Math.max(1, Math.round(d));
  R.vida -= d;
  R.furia += d / st.vida * FURIA.enche_por_dano;
  ev({ t: 'apanha', v: d });
}

function morrer() {
  S.stats.mortes++;
  if (R.modo === 'mapa') S.taxa.mortes++;
  const perda = Math.floor(S.xp * CFG.Morte_perda_xp);
  S.xp -= perda;
  ev({ t: 'morreu', perda });
  const eraChefe = R.modo === 'chefe';
  R.morto = CFG.Morte_espera_s; R.mons = []; R.modo = 'mapa'; R.chefeT = 0;
  if (eraChefe) ev({ t: 'toast', txt: 'O Bispo venceu dessa vez. Fique mais forte e tente de novo.', c: 'ruim' });
}

function tick(dt) {
  // taxa de rendimento recente (usada só como referência)
  if (R.modo === 'mapa') {
    const dec = Math.pow(0.999, dt);
    for (const k in S.taxa) if (k !== 'seg') S.taxa[k] *= dec;
    S.taxa.seg = S.taxa.seg * dec + dt;
  }
  R.stT -= dt;
  if (R.stT <= 0) { R.st = calcStats(S); R.stT = 1; }
  const st = R.st;

  if (R.morto > 0) {
    R.morto -= dt;
    if (R.morto <= 0) { R.vida = st.vida; R.furia = 0; R.pausa = 0.5; ev({ t: 'reviveu' }); }
    return;
  }
  for (const k in R.cds) R.cds[k] = Math.max(0, R.cds[k] - dt);
  R.brado = Math.max(0, R.brado - dt);
  R.pocaoCd = Math.max(0, R.pocaoCd - dt);

  if (R.modo === 'chefe') {
    R.chefeT -= dt;
    if (R.chefeT <= 0) {
      ev({ t: 'toast', txt: 'Tempo esgotado! O Bispo de Cera se recolheu.', c: 'ruim' });
      R.modo = 'mapa'; R.mons = []; R.pausa = 2; R.chefeT = 0;
      return;
    }
  }

  if (!vivos().length) {
    R.mons = [];
    R.vida = Math.min(st.vida, R.vida + st.vida * 0.12 * dt);
    R.pausa -= dt;
    if (R.pausa <= 0) { novaOnda(); R.pausa = 1.2; }
    return;
  }

  // Fúria
  R.furia += FURIA.enche_por_s * dt;
  if (R.furia >= 100) {
    R.furia = 0;
    ev({ t: 'skill', nome: 'Fúria!', id: 'furia' });
    for (const m of vivos().slice(0, FURIA.alvos)) acertar(m, FURIA.dano);
  }
  // Skills por prioridade
  for (let i = 0; i < Math.min(MAX_SKILLS_EQUIPADAS, S.skills.length); i++) {
    const sk = SKILLS.find(k => k.id === S.skills[i]);
    if (!sk || sk.nivel > S.nivel || S.skillsOff.includes(sk.id)) continue;
    if ((R.cds[sk.id] || 0) > 0) continue;
    if (!vivos().length) break;
    usarSkill(sk);
    R.cds[sk.id] = sk.recarga;
    break; // uma skill por vez, na ordem
  }
  // Ataque básico
  R.atkT -= dt;
  if (R.atkT <= 0) {
    R.atkT += 1 / st.aps;
    const alvo = vivos()[0];
    if (alvo) { acertar(alvo, 1); ev({ t: 'ataque' }); }
  }
  // Monstros atacam
  for (const m of vivos()) {
    if (m.atord > 0) { m.atord -= dt; continue; }
    m.atkT -= dt;
    if (m.atkT <= 0) { m.atkT += 1 / CFG.Mon_APS; heroiApanha(m); }
  }
  // Poção
  if (R.vida > 0 && R.vida < st.vida * CFG.Pocao_limite && S.pocoes > 0 && R.pocaoCd <= 0) {
    S.pocoes--; R.pocaoCd = CFG.Pocao_recarga_s;
    const c = Math.round(st.vida * CFG.Pocao_cura); R.vida = Math.min(st.vida, R.vida + c);
    ev({ t: 'cura', v: c }); marcar('heroi');
  }
  if (R.vida <= 0) morrer();
}

// ---------------------------------------------------------------------
// Progresso offline: roda a mesma simulação em silêncio, a 70%
// ---------------------------------------------------------------------
function aplicarOffline(segFora) {
  const seg = Math.min(segFora, CFG.Offline_max_h * 3600);
  const simular = seg * CFG.Offline_rend;
  if (simular < 20) return null;
  const antes = { nivel: S.nivel, brasas: S.brasas, pedras: S.pedras, mortes: S.stats.mortes, abates: S.stats.abates,
    xpTotal: xpAcumulado() };
  if (R.modo === 'chefe') { R.modo = 'mapa'; R.mons = []; R.chefeT = 0; }
  R.novos = 0; R.vendidos = 0;
  SILENCIO = true;
  const passo = 0.25;
  const t0 = performance.now();
  let t = 0;
  for (; t < simular; t += passo) {
    tick(passo);
    if (performance.now() - t0 > 2500) break; // trava de segurança em celular lento
  }
  SILENCIO = false;
  EV = [];
  return {
    fora: seg, simulado: t, niveis: S.nivel - antes.nivel, xp: xpAcumulado() - antes.xpTotal,
    brasas: S.brasas - antes.brasas, pedras: S.pedras - antes.pedras, abates: S.stats.abates - antes.abates,
    mortes: S.stats.mortes - antes.mortes, itens: R.novos, vendidos: R.vendidos,
  };
}
function xpAcumulado() { let t = S.xp; for (let n = 1; n < S.nivel; n++) t += xpProx(n); return t; }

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

// ---------- palco ----------
const monEls = new Map();
function posMonstro(i, n, tipo) {
  if (tipo === 'Chefe') return { l: 30, b: 0 };
  const col = i % 3, lin = Math.floor(i / 3);
  return { l: 8 + col * 30 + lin * 14, b: lin * 42 + (col % 2) * 10 };
}
function desenharMonstros() {
  const cont = $('#monstros');
  const ids = new Set(R.mons.map(m => m.uid));
  for (const [uid, el] of monEls) if (!ids.has(uid) && !el.classList.contains('morre')) { el.remove(); monEls.delete(uid); }
  R.mons.forEach((m, i) => {
    let el = monEls.get(m.uid);
    if (!el && m.vida <= 0) return;
    if (!el) {
      el = document.createElement('div');
      el.className = 'mon ' + m.tipo.toLowerCase();
      el.innerHTML = `<div class="hp"><i></i></div><img src="${sprite(m.def.id)}" data-sprite="${m.def.id}" alt="${m.def.nome}">`;
      cont.appendChild(el); monEls.set(m.uid, el);
    }
    const p = posMonstro(i, R.mons.length, m.tipo);
    el.style.left = p.l + '%'; el.style.bottom = p.b + '%'; el.style.zIndex = 10 - Math.floor(i / 3);
    el.querySelector('.hp i').style.width = clamp(m.vida / m.vidaMax, 0, 1) * 100 + '%';
    el.classList.toggle('atord', m.atord > 0 && m.vida > 0);
  });
}
function pontoMonstro(uid) {
  const el = monEls.get(uid), palco = $('#palco').getBoundingClientRect();
  if (!el) return { x: palco.width * 0.7, y: palco.height * 0.5 };
  const r = el.getBoundingClientRect();
  return { x: r.left - palco.left + r.width / 2, y: r.top - palco.top + 10 };
}
function pontoHeroi() {
  const r = $('#heroi').getBoundingClientRect(), palco = $('#palco').getBoundingClientRect();
  return { x: r.left - palco.left + r.width / 2, y: r.top - palco.top };
}
function fxNum(p, txt, cls) {
  const d = document.createElement('div');
  d.className = 'num ' + cls; d.textContent = txt;
  d.style.left = (p.x + rnd(-14, 14)) + 'px'; d.style.top = (p.y + rnd(-8, 8)) + 'px';
  d.style.transform = 'translateX(-50%)';
  $('#fx').appendChild(d); setTimeout(() => d.remove(), 1100);
}
function fxForma(cls, p) {
  const d = document.createElement('div'); d.className = cls;
  d.style.left = (p.x - (cls === 'arco' ? 60 : 80)) + 'px'; d.style.top = (p.y - (cls === 'arco' ? 40 : 60)) + 'px';
  $('#fx').appendChild(d); setTimeout(() => d.remove(), 500);
}
function flash(el, cls, ms = 110) { if (!el) return; el.classList.add(cls); setTimeout(() => el.classList.remove(cls), ms); }
function aviso(txt, ms = 1800) {
  const a = $('#aviso-palco'); a.textContent = txt;
  clearTimeout(aviso._t); aviso._t = setTimeout(() => a.textContent = '', ms);
}

function processarEventos() {
  const lista = EV; EV = [];
  let danos = 0;
  for (const e of lista) {
    switch (e.t) {
      case 'dano':
        if (danos++ < 14) fxNum(pontoMonstro(e.uid), fmt(e.v), e.crit ? 'crit' : '');
        flash(monEls.get(e.uid), 'hit'); break;
      case 'morte': {
        const el = monEls.get(e.uid);
        if (el) { fxNum(pontoMonstro(e.uid), `+${fmt(e.xp)} XP`, 'xp'); el.classList.add('morre');
          setTimeout(() => { el.remove(); monEls.delete(e.uid); }, 380); }
        break; }
      case 'drop': {
        const p = pontoMonstro(e.uid), d = document.createElement('div');
        d.className = 'drop'; d.textContent = e.icone; d.style.setProperty('--c', e.cor);
        d.style.left = (p.x - 11) + 'px'; d.style.top = (p.y + 30) + 'px';
        $('#fx').appendChild(d); setTimeout(() => d.remove(), 1450); break; }
      case 'ataque': flash($('#heroi'), 'ataca', 220); break;
      case 'apanha': fxNum(pontoHeroi(), '-' + fmt(e.v), 'heroi'); flash($('#heroi'), 'apanha', 90); break;
      case 'esq': fxNum(pontoHeroi(), 'esquivou', 'esq'); break;
      case 'cura': fxNum(pontoHeroi(), '+' + fmt(e.v) + ' 🧪', 'cura'); break;
      case 'skill': {
        const ph = pontoHeroi();
        fxNum({ x: ph.x + 30, y: ph.y - 10 }, e.nome, 'skill');
        const alvo = R.mons.find(m => m.vida > 0) || R.mons[0];
        const p = alvo ? pontoMonstro(alvo.uid) : { x: ph.x + 120, y: ph.y + 30 };
        if (e.id === 'meialua' || e.id === 'ancora') fxForma('arco', { x: p.x, y: p.y + 30 });
        if (e.id === 'furia') fxForma('explosao', { x: p.x + 20, y: p.y + 40 });
        break; }
      case 'nivel':
        toast(`Subiu pro nível ${S.nivel}! +${CLASSE.pontos_por_nivel} pontos pra distribuir`, 'ouro');
        fxNum(pontoHeroi(), 'NÍVEL ' + S.nivel, 'crit'); break;
      case 'morreu':
        $('#heroi').classList.add('morto'); aviso('Você caiu... voltando à Cidadela', 3000);
        toast(`O Vigia caiu. Perdeu ${fmt(e.perda)} XP. Esse mapa tá pesado?`, 'ruim'); break;
      case 'reviveu': $('#heroi').classList.remove('morto'); break;
      case 'onda': desenharMonstros(); break;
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
  $('#hud-mapa').textContent = R.modo === 'chefe' ? '⚔ Chefe: Bispo de Cera' : mapaAtual().nome;
  $('#hud-brasas').textContent = fmt(S.brasas);
  $('#hud-pedras').textContent = fmt(S.pedras);
  $('#hud-pocoes').textContent = fmt(S.pocoes);
  $('#heroi').classList.toggle('brado', R.brado > 0);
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

function desenharFundo() {
  const m = mapaAtual();
  $('#palco').style.background = R.modo === 'chefe'
    ? 'linear-gradient(180deg,#3a0d14 0%,#2a1a14 45%,#140b0b 75%,#090606 100%)' : m.fundo;
  $('#chao').style.background = m.chao;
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
  $('#aba-heroi').innerHTML = `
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
$('#aba-heroi').addEventListener('click', e => {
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
    $('#ok-apagar').onclick = () => { S = novoJogo(); resetLuta(); salvar(); marcarTudo(); desenharFundo(); fecharModal(); toast('Novo Vigia criado.'); };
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
    const bloq = S.nivel < m.nivel_min, atual = S.mapa === m.id && R.modo === 'mapa';
    const mons = m.monstros.map(x => `<div><img src="${sprite(x.id)}" data-sprite="${x.id}" alt="">${x.nome} <small style="color:var(--txt3)">nv${x.nivel}${x.tipo === 'Elite' ? ' · elite' : ''}</small></div>`).join('');
    return `<div class="mapa ${atual ? 'atual' : ''} ${bloq ? 'bloq' : ''}">
      <div class="faixa" style="background:${m.fundo}"><b>${m.nome}</b><span>Nv ${m.faixa}</span></div>
      <div class="corpo"><div class="mons">${mons}</div>
        ${atual ? '<button class="btn" disabled style="width:100%">Caçando aqui</button>'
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
  $('#aba-mapas').innerHTML = `<p class="dica">O herói caça sozinho no mapa escolhido, inclusive com o jogo fechado (até 8 h, rendendo 70%).</p>${cards}${chefe}`;
}
$('#aba-mapas').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.mapa) {
    S.mapa = b.dataset.mapa; S.taxa = { seg: 0, xp: 0, brasas: 0, abates: 0, mortes: 0 };
    const vida = R.vida; resetLuta(); R.vida = Math.min(vida, R.st.vida);
    monEls.forEach(el => el.remove()); monEls.clear();
    desenharFundo(); aviso(mapaAtual().nome); salvar();
  } else if (b.id === 'desafiar') {
    monEls.forEach(el => el.remove()); monEls.clear();
    iniciarChefe(); desenharFundo();
  }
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
let ultimoSave = Date.now();
function loop() {
  const agora = performance.now();
  let dt = (agora - ultimoTick) / 1000;
  ultimoTick = agora;
  if (dt > 5) {
    // aba ficou em segundo plano: conta como offline
    const r = aplicarOffline(dt);
    if (r && r.fora > 60) mostrarOffline(r);
    dt = 0;
  }
  while (dt > 0) { const p = Math.min(dt, 0.1); tick(p); dt -= p; }
  processarEventos();
  desenharMonstros();
  desenharBarras();
  renderAbas();
  if (Date.now() - ultimoSave > 5000) { salvar(); ultimoSave = Date.now(); }
}

function iniciar() {
  $('#heroi-img').src = sprite(CLASSE.sprite); $('#heroi-img').dataset.sprite = CLASSE.sprite;
  S = carregar();
  const primeiraVez = !S;
  if (!S) S = novoJogo();
  // compat: garante campos novos
  S.skillsOff = S.skillsOff || []; S.stats = S.stats || { abates: 0, mortes: 0, refinos: 0 };
  resetLuta();
  desenharFundo();
  if (!primeiraVez) {
    const fora = (Date.now() - (S.ultimo || Date.now())) / 1000;
    const r = aplicarOffline(fora);
    if (r && fora > 60) mostrarOffline(r);
    resetLuta(); desenharFundo();
  } else {
    abrirModal(`<h3>Bem-vindo a Ocaso</h3>
      <p class="resumo">O sol se partiu e o mundo vive num crepúsculo eterno. Você é um <b>Vigia de Ferro</b>, um Portador que carrega uma Brasa no peito.</p>
      <p class="dica">O combate é automático. Você escolhe o mapa, distribui os pontos de atributo, ordena as skills, equipa e refina os itens. O Vigia continua caçando mesmo com o jogo fechado.</p>
      <div class="botoes"><button class="btn prim" onclick="fecharModal()">Começar a caçada</button></div>`);
  }
  salvar();
  setInterval(loop, 100);
  document.addEventListener('visibilitychange', () => { if (document.hidden) salvar(); });
  window.addEventListener('pagehide', salvar);
}
iniciar();
