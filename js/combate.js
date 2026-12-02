// =====================================================================
// CINZELUME — simulação do mundo: herói anda, procura monstro e luta.
// Roda igual ao vivo e no cálculo offline (sem tela).
// =====================================================================
'use strict';

const VEL_HEROI = 3.6;        // tiles por segundo
const ALCANCE = 1.25;         // alcance do golpe básico (tiles)
const RAIO_SKILL = 2.3;       // raio das skills em área
const AGGRO = 2.6, AGGRO_CHEFE = 5;
const VEL_MON = 2.3, VEL_PASSEIO = 0.8;
const COLEIRA = 9;            // monstro volta pra zona se for arrastado longe
const POR_ZONA = { Comum: 4, Elite: 2 };
const RESPAWN = { Comum: 7, Elite: 14 };

let R;
let EV = [];
let SILENCIO = false;
function ev(e) { if (!SILENCIO) EV.push(e); }
function mapaAtual() { return MAPAS.find(m => m.id === S.mapa); }
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

function criarMonstro(def, zona) {
  const t = TIPOS[def.tipo], n = def.nivel;
  const m = {
    uid: Math.random().toString(36).slice(2), def, nivel: n, tipo: def.tipo, zona,
    vidaMax: Math.round(CFG.Mon_HP_base * Math.pow(n, CFG.Mon_HP_exp) * t.hp),
    dano: Math.max(1, Math.round(CFG.Mon_Dano_base * Math.pow(n, CFG.Mon_Dano_exp) * t.dano)),
    defesa: Math.round(CFG.Mon_Def_por_nivel * n),
    xp: Math.round(CFG.Mon_XP_base * Math.pow(n, CFG.Mon_XP_exp) * t.xp),
    brasas: Math.round(CFG.Brasa_por_nivel * n * t.brasa),
    atkT: rnd(0.5, 1.2), atord: 0, x: 0, y: 0, face: -1, estado: 'parado', passeioT: rnd(0, 3), destino: null, respawnT: 0, hitT: 0,
  };
  m.vida = m.vidaMax;
  return m;
}

function resetLuta() {
  const st = calcStats(S);
  R = { mundo: null, M: null, h: { x: 0, y: 0, alvo: null, path: [], pathT: 0, atkT: 0.3, face: 1, andando: false, golpeT: 0 },
    vida: st.vida, mons: [], furia: 0, cds: {}, brado: 0, morto: 0, pocaoCd: 0, chefeT: 0, modo: 'cidade', st, stT: 0, saidaT: 0 };
  entrarMundo('cidadela');
}

function entrarMundo(id, ponto) {
  const M = mundo(id);
  R.mundo = id; R.M = M; R.mons = [];
  const p = ponto || (id === 'cidadela' ? LAYOUTS.cidadela.spawn : M.entrada);
  R.h.x = p.x; R.h.y = p.y; R.h.alvo = null; R.h.path = []; R.h.pathT = 0;
  R.modo = id === 'cidadela' ? 'cidade' : id === 'cripta' ? 'chefe' : 'mapa';
  if (id === 'cripta') {
    const b = criarMonstro(CHEFE, { x: 9, y: 5 }); b.x = 9.5; b.y = 5.5; R.mons.push(b);
    R.chefeT = CHEFE.tempo_limite;
  } else if (R.modo === 'mapa') {
    const mapa = MAPAS.find(m => m.id === id);
    for (const z of M.zonas) {
      const def = mapa.monstros[z.m];
      for (let i = 0; i < POR_ZONA[def.tipo]; i++) {
        const m = criarMonstro(def, z); const q = pontoLivrePerto(M, z.x + 0.5, z.y + 0.5, 2.2);
        m.x = q.x; m.y = q.y; R.mons.push(m);
      }
    }
  }
  ev({ t: 'mundo', id });
}

function iniciarChefe() {
  ev({ t: 'teleporte' });
  entrarMundo('cripta');
  ev({ t: 'aviso', txt: 'O Bispo de Cera desperta!' });
  marcar('mapas');
}

function irParaMapa(id) {
  S.mapa = id; S.taxa = { seg: 0, xp: 0, brasas: 0, abates: 0, mortes: 0 };
  if (R.mundo !== 'cidadela') { ev({ t: 'teleporte' }); entrarMundo('cidadela'); }
  else { R.h.path = []; R.h.pathT = 0; }
  ev({ t: 'aviso', txt: `Rumo a ${mapaAtual().nome}` });
}

// ---------- golpes ----------
function acertar(mon, mult) {
  if (!mon || mon.vida <= 0) return 0;
  const st = R.st;
  let dano = st.pa * mult * rnd(0.92, 1.08);
  const crit = Math.random() < st.crit;
  if (crit) dano *= CFG.Crit_mult;
  const red = mon.defesa / (mon.defesa + CFG.K_def * S.nivel);
  dano = Math.max(1, Math.round(dano * (1 - red)));
  mon.vida -= dano; mon.hitT = 0.12;
  if (mon.estado !== 'caca') mon.estado = 'caca';
  ev({ t: 'dano', x: mon.x, y: mon.y, v: dano, crit });
  if (mon.vida <= 0) matar(mon);
  return dano;
}
const vivos = () => R.mons.filter(m => m.vida > 0);
function pertoDoHeroi(raio) { return vivos().filter(m => dist(m, R.h) <= raio).sort((a, b) => dist(a, R.h) - dist(b, R.h)); }

function usarSkill(sk) {
  if (sk.id === 'brado') { R.brado = sk.duracao; ev({ t: 'skill', nome: sk.nome, id: 'brado' }); return true; }
  const alvos = sk.alvos === 1 ? [R.h.alvo].filter(m => m && m.vida > 0) : pertoDoHeroi(RAIO_SKILL).slice(0, sk.alvos);
  if (!alvos.length) return false;
  ev({ t: 'skill', nome: sk.nome, id: sk.id, x: R.h.x, y: R.h.y });
  for (const m of alvos) {
    if (sk.id === 'ancora') { m.x += (R.h.x - m.x) * 0.5; m.y += (R.h.y - m.y) * 0.5; if (!andavel(R.M, m.x, m.y)) { m.x = R.h.x; m.y = R.h.y; } }
    acertar(m, sk.dano);
    if (sk.atordoa && m.vida > 0) m.atord = sk.atordoa;
  }
  return true;
}

function matar(mon) {
  S.stats.abates++;
  ganharXP(mon.xp);
  ganharBrasas(mon.brasas);
  if (R.modo === 'mapa') S.taxa.abates++;
  mon.respawnT = RESPAWN[mon.tipo] || 9999;
  if (R.h.alvo === mon) R.h.alvo = null;
  const t = TIPOS[mon.tipo];
  ev({ t: 'morte', x: mon.x, y: mon.y, xp: mon.xp });
  if (mon.tipo === 'Chefe') return vencerChefe(mon);
  if (Math.random() < t.item) dropItem(mon);
  if (Math.random() < t.pedra) { S.pedras++; ev({ t: 'drop', x: mon.x, y: mon.y, icone: '🪨', cor: '#c9c9c9' }); }
}

function dropItem(mon, rarForcada) {
  const slot = pick(SLOTS).id;
  const rar = rarForcada || (Math.random() < CHANCE_MARCADO[mon.tipo] ? 'Marcado' : 'Comum');
  const nivel = clamp(Math.round(mon.nivel * rnd(0.85, 1.0)), 1, CFG.Nivel_max);
  const it = criarItem(S, slot, nivel, rar);
  ev({ t: 'drop', x: mon.x + rnd(-0.4, 0.4), y: mon.y + rnd(-0.3, 0.3), icone: iconeItem(it), cor: RARIDADES[rar].cor });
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
    if (mapa) ev({ t: 'toast', txt: `Portal liberado: ${mapa.nome}!`, c: 'ouro' });
    if (S.nivel === CHEFE.nivel_libera) ev({ t: 'toast', txt: 'A Cripta do Bispo de Cera abriu! Desafie na aba Mapas.', c: 'ouro' });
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
  R.chefeT = 0; R.saidaT = 4;
  marcar('mapas');
}

function heroiApanha(mon) {
  const st = R.st;
  if (Math.random() < st.esq) { ev({ t: 'esq', x: R.h.x, y: R.h.y }); return; }
  let d = mon.dano * rnd(0.9, 1.1);
  d *= 1 - st.def / (st.def + CFG.K_def * mon.nivel);
  if (R.brado > 0) d *= 1 - SKILLS.find(k => k.id === 'brado').reducao;
  d = Math.max(1, Math.round(d));
  R.vida -= d;
  R.furia += d / st.vida * FURIA.enche_por_dano;
  ev({ t: 'apanha', x: R.h.x, y: R.h.y, v: d });
}

function morrer() {
  S.stats.mortes++;
  if (R.modo === 'mapa') S.taxa.mortes++;
  const perda = Math.floor(S.xp * CFG.Morte_perda_xp);
  S.xp -= perda;
  const eraChefe = R.modo === 'chefe';
  ev({ t: 'morreu', perda });
  R.morto = CFG.Morte_espera_s; R.h.alvo = null; R.h.path = [];
  for (const m of R.mons) if (m.estado === 'caca') m.estado = 'volta';
  if (eraChefe) { R.chefeT = 0; ev({ t: 'toast', txt: 'O Bispo venceu dessa vez. Fique mais forte e tente de novo.', c: 'ruim' }); }
}

// ---------- movimento ----------
function mover(ent, alvoX, alvoY, vel, dt) {
  const dx = alvoX - ent.x, dy = alvoY - ent.y, d = Math.hypot(dx, dy);
  if (d < 0.01) return true;
  const passo = Math.min(d, vel * dt);
  const nx = ent.x + dx / d * passo, ny = ent.y + dy / d * passo;
  if (andavel(R.M, nx, ny)) { ent.x = nx; ent.y = ny; }
  else if (andavel(R.M, nx, ent.y)) ent.x = nx;
  else if (andavel(R.M, ent.x, ny)) ent.y = ny;
  if (Math.abs(dx) > 0.05) ent.face = dx > 0 ? 1 : -1;
  return passo >= d;
}
function seguirCaminho(dt) {
  const h = R.h;
  let resta = VEL_HEROI * dt;
  while (resta > 0 && h.path.length) {
    const p = h.path[0], d = dist(h, p);
    if (d <= resta) { h.x = p.x; h.y = p.y; resta -= d; h.path.shift(); if (Math.abs(p.x - h.x) > 0.05) h.face = p.x > h.x ? 1 : -1; }
    else { if (Math.abs(p.x - h.x) > 0.05) h.face = p.x > h.x ? 1 : -1; h.x += (p.x - h.x) / d * resta; h.y += (p.y - h.y) / d * resta; resta = 0; }
  }
  h.andando = true;
}

function escolherAlvo() {
  const vs = vivos();
  if (!vs.length) return null;
  const cacando = vs.filter(m => m.estado === 'caca');
  const lista = cacando.length ? cacando : vs;
  let melhor = null, md = 1e9;
  for (const m of lista) { const d = dist(m, R.h); if (d < md) { md = d; melhor = m; } }
  return melhor;
}

// ---------- tick ----------
function tick(dt) {
  if (R.modo === 'mapa') {
    const dec = Math.pow(0.999, dt);
    for (const k in S.taxa) if (k !== 'seg') S.taxa[k] *= dec;
    S.taxa.seg = S.taxa.seg * dec + dt;
  }
  R.stT -= dt;
  if (R.stT <= 0) { R.st = calcStats(S); R.stT = 1; }
  const st = R.st, h = R.h;
  h.andando = false; h.golpeT = Math.max(0, h.golpeT - dt);

  atualizarMonstros(dt);

  if (R.morto > 0) {
    R.morto -= dt;
    if (R.morto <= 0) { entrarMundo('cidadela'); R.vida = st.vida; R.furia = 0; ev({ t: 'reviveu' }); }
    return;
  }
  for (const k in R.cds) R.cds[k] = Math.max(0, R.cds[k] - dt);
  R.brado = Math.max(0, R.brado - dt);
  R.pocaoCd = Math.max(0, R.pocaoCd - dt);

  // ----- cidade: anda até o portal do mapa escolhido -----
  if (R.modo === 'cidade') {
    R.vida = Math.min(st.vida, R.vida + st.vida * 0.25 * dt);
    const p = PORTAIS_CIDADE[S.mapa];
    if (!h.path.length || h.pathT <= 0) { h.path = caminho(R.M, h.x, h.y, p.x, p.y); h.pathT = 2; }
    h.pathT -= dt;
    seguirCaminho(dt);
    if (dist(h, p) < 0.6) { ev({ t: 'teleporte' }); entrarMundo(S.mapa); }
    return;
  }

  // ----- sala do chefe -----
  if (R.modo === 'chefe') {
    if (R.saidaT > 0) { R.saidaT -= dt; if (R.saidaT <= 0) { ev({ t: 'teleporte' }); entrarMundo(CHEFE.mapa); } return; }
    R.chefeT -= dt;
    if (R.chefeT <= 0) {
      ev({ t: 'toast', txt: 'Tempo esgotado! O Bispo de Cera se recolheu.', c: 'ruim' });
      ev({ t: 'teleporte' }); entrarMundo(CHEFE.mapa); return;
    }
  }

  // ----- caça -----
  const emCombate = R.mons.some(m => m.vida > 0 && m.estado === 'caca');
  if (!emCombate) R.vida = Math.min(st.vida, R.vida + st.vida * 0.05 * dt);

  if (!h.alvo || h.alvo.vida <= 0) { h.alvo = escolherAlvo(); h.path = []; h.pathT = 0; }
  const alvo = h.alvo;
  if (!alvo) return;
  const d = dist(h, alvo);
  if (d > ALCANCE) {
    h.pathT -= dt;
    if (h.pathT <= 0 || !h.path.length) { h.path = caminho(R.M, h.x, h.y, alvo.x, alvo.y); if (h.path.length) h.path.pop(); h.pathT = 0.5; }
    if (h.path.length) seguirCaminho(dt); else mover(h, alvo.x, alvo.y, VEL_HEROI, dt);
    if (d > 6 && !emCombate) return; // ainda longe: só anda
  }
  if (Math.abs(alvo.x - h.x) > 0.05) h.face = alvo.x > h.x ? 1 : -1;

  if (emCombate || d <= ALCANCE) {
    R.furia += FURIA.enche_por_s * dt;
    if (R.furia >= 100) {
      const alvosF = pertoDoHeroi(RAIO_SKILL).slice(0, FURIA.alvos);
      if (alvosF.length) {
        R.furia = 0;
        ev({ t: 'skill', nome: 'Fúria!', id: 'furia', x: h.x, y: h.y });
        for (const m of alvosF) acertar(m, FURIA.dano);
      } else R.furia = 100;
    }
  }
  if (d <= ALCANCE) {
    // skills na ordem de prioridade (uma por vez)
    for (let i = 0; i < Math.min(MAX_SKILLS_EQUIPADAS, S.skills.length); i++) {
      const sk = SKILLS.find(k => k.id === S.skills[i]);
      if (!sk || sk.nivel > S.nivel || S.skillsOff.includes(sk.id)) continue;
      if ((R.cds[sk.id] || 0) > 0) continue;
      if (usarSkill(sk)) { R.cds[sk.id] = sk.recarga; h.golpeT = 0.2; break; }
    }
    h.atkT -= dt;
    if (h.atkT <= 0) {
      h.atkT += 1 / st.aps;
      if (h.alvo && h.alvo.vida > 0) { acertar(h.alvo, 1); h.golpeT = 0.2; }
    }
  } else h.atkT = Math.min(h.atkT, 0.3);

  if (R.vida > 0 && R.vida < st.vida * CFG.Pocao_limite && S.pocoes > 0 && R.pocaoCd <= 0) {
    S.pocoes--; R.pocaoCd = CFG.Pocao_recarga_s;
    const c = Math.round(st.vida * CFG.Pocao_cura); R.vida = Math.min(st.vida, R.vida + c);
    ev({ t: 'cura', x: h.x, y: h.y, v: c }); marcar('heroi');
  }
  if (R.vida <= 0) morrer();
}

function atualizarMonstros(dt) {
  const h = R.h, vivo = R.morto <= 0 && R.modo !== 'cidade';
  for (const m of R.mons) {
    m.hitT = Math.max(0, m.hitT - dt);
    if (m.vida <= 0) {
      if (m.tipo === 'Chefe') continue;
      m.respawnT -= dt;
      if (m.respawnT <= 0) {
        const q = pontoLivrePerto(R.M, m.zona.x + 0.5, m.zona.y + 0.5, 2.2);
        m.x = q.x; m.y = q.y; m.vida = m.vidaMax; m.estado = 'parado'; m.atord = 0; m.nasceu = 0.6;
      }
      continue;
    }
    if (m.nasceu) m.nasceu = Math.max(0, m.nasceu - dt);
    const d = dist(m, h);
    const casa = { x: m.zona.x + 0.5, y: m.zona.y + 0.5 };
    if (m.estado === 'parado' && vivo && d < (m.tipo === 'Chefe' ? AGGRO_CHEFE : AGGRO)) m.estado = 'caca';
    if (m.estado === 'caca' && (!vivo || dist(m, casa) > COLEIRA)) m.estado = 'volta';
    if (m.atord > 0) { m.atord -= dt; continue; }
    if (m.estado === 'volta') {
      if (mover(m, casa.x, casa.y, VEL_MON * 1.3, dt) || dist(m, casa) < 0.5) { m.estado = 'parado'; m.vida = m.vidaMax; }
      continue;
    }
    if (m.estado === 'parado') {
      m.passeioT -= dt;
      if (m.passeioT <= 0) { m.destino = pontoLivrePerto(R.M, casa.x, casa.y, 2.4); m.passeioT = rnd(2.5, 6); }
      if (m.destino && mover(m, m.destino.x, m.destino.y, VEL_PASSEIO, dt)) m.destino = null;
      continue;
    }
    // caçando o herói
    const alcanceMon = m.tipo === 'Chefe' ? 1.6 : 1.0;
    if (d > alcanceMon) mover(m, h.x, h.y, VEL_MON, dt);
    else {
      if (Math.abs(h.x - m.x) > 0.05) m.face = h.x > m.x ? 1 : -1;
      m.atkT -= dt;
      if (m.atkT <= 0) { m.atkT += 1 / CFG.Mon_APS; heroiApanha(m); m.golpeT = 0.2; }
    }
    m.golpeT = Math.max(0, (m.golpeT || 0) - dt);
  }
  // não deixa monstros se empilharem
  const cs = R.mons.filter(m => m.vida > 0 && m.estado === 'caca');
  for (let i = 0; i < cs.length; i++) for (let j = i + 1; j < cs.length; j++) {
    const a = cs[i], b = cs[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 0.01;
    if (d < 0.7) {
      const p = (0.7 - d) / 2, ux = dx / d * p, uy = dy / d * p;
      if (andavel(R.M, a.x - ux, a.y - uy)) { a.x -= ux; a.y -= uy; }
      if (andavel(R.M, b.x + ux, b.y + uy)) { b.x += ux; b.y += uy; }
    }
  }
}

// ---------------------------------------------------------------------
// Progresso offline: roda a mesma simulação em silêncio, a 70%
// ---------------------------------------------------------------------
function aplicarOffline(segFora) {
  const seg = Math.min(segFora, CFG.Offline_max_h * 3600);
  const simular = seg * CFG.Offline_rend;
  if (simular < 20) return null;
  const antes = { nivel: S.nivel, brasas: S.brasas, pedras: S.pedras, mortes: S.stats.mortes, abates: S.stats.abates, xpTotal: xpAcumulado() };
  if (R.modo === 'chefe') entrarMundo(CHEFE.mapa);
  R.novos = 0; R.vendidos = 0;
  SILENCIO = true;
  const passo = 0.25, t0 = performance.now();
  let t = 0;
  for (; t < simular; t += passo) {
    tick(passo);
    if (performance.now() - t0 > 3000) break; // trava de segurança em celular lento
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
