// =====================================================================
// CINZELUME — dados do jogo
// Todos os números vêm da planilha de balanceamento v0.1 (aba Ajustes,
// Classes, Skills e Monstros). Pra rebalancear, mexa só aqui.
// =====================================================================

const CFG = {
  // Herói
  HP_base: 100, HP_por_nivel: 10, HP_por_vigor: 10,
  Arma_base: 10, Arma_por_nivel: 3, Armadura_por_nivel: 4, Def_por_vigor: 0.5,
  // Combate
  K_def: 15,
  Crit_base: 0.05, Crit_por_des: 0.001, Crit_max: 0.5, Crit_mult: 1.5,
  APS_base: 1.0, APS_por_des: 0.001, APS_max: 2.5,
  Esq_por_des: 0.0007, Esq_max: 0.3,
  // Monstros
  Mon_HP_base: 60, Mon_HP_exp: 1.05,
  Mon_Dano_base: 0.45, Mon_Dano_exp: 1.0,
  Mon_Def_por_nivel: 2, Mon_APS: 0.8,
  Onda_min: 3, Onda_max: 5,            // planilha usa média 4
  Mon_XP_base: 10, Mon_XP_exp: 1.1,
  Brasa_por_nivel: 2,
  // Progressão
  XP_base: 100, XP_exp: 1.6,
  Nivel_max: 90,                        // teto do MVP
  // Offline (GDD)
  Offline_max_h: 8, Offline_rend: 0.7,
  // Morte (GDD): perde 10 s e um pouco do XP do nível atual
  Morte_espera_s: 10, Morte_perda_xp: 0.10,
  // Poções
  Pocao_cura: 0.5, Pocao_limite: 0.3, Pocao_recarga_s: 6,
  // Inventário
  Mochila_max: 40,
};

const TIPOS = {
  //        vida  dano  xp   brasas  item  pedra
  Comum: { hp: 1.0, dano: 1.0, xp: 1.0, brasa: 1.0, item: 0.08, pedra: 0.03 },
  Elite: { hp: 1.6, dano: 1.0, xp: 1.8, brasa: 1.8, item: 0.15, pedra: 0.06 },
  Chefe: { hp: 8.0, dano: 1.5, xp: 30, brasa: 25, item: 1.0, pedra: 1.0 },
};

// Classe jogável do MVP
const CLASSE = {
  nome: 'Vigia de Ferro',
  base: { For: 28, Des: 20, Vig: 25, Ess: 10 },
  pontos_por_nivel: 5,
  auto: { For: 0.5, Des: 0.1, Vig: 0.4, Ess: 0 }, // perfil do botão "auto"
  peso: { For: 1.0, Des: 0.2, Ess: 0 },           // peso no poder de ataque
  mult_armadura: 1.3,
  sprite: 'heroi-vigia', // ícone (js/sprites.js); o boneco no mapa é montado em camadas (js/visual.js)
  visual: 'vigia',       // pasta das camadas: assets/sprites/heroi/vigia/
};

// Skills do Vigia (aba Skills). tipo: ativa | passiva | defensiva
const SKILLS = [
  { id: 'meialua', nome: 'Corte em Meia-Lua', tipo: 'ativa', nivel: 1, dano: 1.8, alvos: 3, recarga: 4,
    desc: 'Golpe em arco que acerta até 3 inimigos.' },
  { id: 'brado', nome: 'Brado de Ferro', tipo: 'defensiva', nivel: 5, dano: 0, alvos: 0, recarga: 20, duracao: 10, reducao: 0.30,
    desc: 'Por 10 s, reduz em 30% o dano recebido.' },
  { id: 'investida', nome: 'Investida de Muralha', tipo: 'ativa', nivel: 30, dano: 2.5, alvos: 1, recarga: 8, atordoa: 1.5,
    desc: 'Avança e atordoa um alvo por 1,5 s.' },
  { id: 'ancora', nome: 'Âncora', tipo: 'ativa', nivel: 60, dano: 1.2, alvos: 4, recarga: 10,
    desc: 'Puxa os inimigos pra perto e acerta até 4.' },
];
// Passiva sempre ligada
const FURIA = { nome: 'Fúria', dano: 3.0, alvos: 4, enche_por_s: 4, enche_por_dano: 250,
  desc: 'Enche com o tempo e ao tomar dano. Cheia, solta um golpe em área (3× ataque, até 4 alvos).' };
const MAX_SKILLS_EQUIPADAS = 4;

// Mapas do MVP (aba Monstros). O 3º monstro de cada mapa é Elite.
const MAPAS = [
  { id: 'campos', nome: 'Campos de Cinza', faixa: '1–20', nivel_min: 1,
    fundo: 'linear-gradient(180deg,#ff9a3c 0%,#c2452d 45%,#3a1d1d 72%,#1d1212 100%)',
    chao: '#2a1a14',
    monstros: [
      { id: 'rato-de-brasa', nome: 'Rato-de-Brasa', tipo: 'Comum', nivel: 5 },
      { id: 'espantalho-oco', nome: 'Espantalho Oco', tipo: 'Comum', nivel: 10 },
      { id: 'lobo-fuligem', nome: 'Lobo Fuligem', tipo: 'Elite', nivel: 15 },
    ] },
  { id: 'bosque', nome: 'Bosque Sussurrante', faixa: '20–50', nivel_min: 20,
    fundo: 'linear-gradient(180deg,#5a3a6b 0%,#2c2340 45%,#14161f 75%,#0d0f14 100%)',
    chao: '#151a14',
    monstros: [
      { id: 'aranha-lanterna', nome: 'Aranha-Lanterna', tipo: 'Comum', nivel: 25 },
      { id: 'cervo-espectral', nome: 'Cervo Espectral', tipo: 'Comum', nivel: 35 },
      { id: 'druida-murcho', nome: 'Druida Murcho', tipo: 'Elite', nivel: 45 },
    ] },
  { id: 'catacumbas', nome: 'Catacumbas de Vela', faixa: '50–90', nivel_min: 50,
    fundo: 'linear-gradient(180deg,#2a1f1a 0%,#3d2a1c 40%,#1a1210 75%,#0c0909 100%)',
    chao: '#1b1410',
    monstros: [
      { id: 'ossudo-acorrentado', nome: 'Ossudo Acorrentado', tipo: 'Comum', nivel: 60 },
      { id: 'carnical-de-cera', nome: 'Carniçal de Cera', tipo: 'Comum', nivel: 70 },
      { id: 'sacerdote-sem-rosto', nome: 'Sacerdote Sem Rosto', tipo: 'Elite', nivel: 80 },
    ] },
];
const CHEFE = { id: 'bispo-de-cera', nome: 'Bispo de Cera', tipo: 'Chefe', nivel: 90, mapa: 'catacumbas',
  nivel_libera: 85, tempo_limite: 120 };

// Itens. 10 slots no MVP (asas ficam pra depois).
const SLOTS = [
  { id: 'arma', nome: 'Arma', icone: '🪓', tipo: 'arma' },
  { id: 'mao2', nome: 'Escudo', icone: '🛡️', tipo: 'armadura' },
  { id: 'elmo', nome: 'Elmo', icone: '⛑️', tipo: 'armadura' },
  { id: 'peito', nome: 'Peitoral', icone: '🦺', tipo: 'armadura' },
  { id: 'calcas', nome: 'Calças', icone: '👖', tipo: 'armadura' },
  { id: 'luvas', nome: 'Luvas', icone: '🧤', tipo: 'armadura' },
  { id: 'botas', nome: 'Botas', icone: '🥾', tipo: 'armadura' },
  { id: 'amuleto', nome: 'Amuleto', icone: '📿', tipo: 'joia' },
  { id: 'anel1', nome: 'Anel', icone: '💍', tipo: 'joia', grupo: 'anel' },
  { id: 'anel2', nome: 'Anel', icone: '💍', tipo: 'joia', grupo: 'anel' },
];
// Nomes originais por slot e faixa de nível
const NOMES_ITENS = {
  arma: ['Machado Gasto', 'Machado de Muralha', 'Espadão Chamuscado', 'Machado Cinzento', 'Lâmina da Vigília'],
  mao2: ['Broquel Rachado', 'Escudo de Tábua Queimada', 'Pavês da Muralha', 'Escudo de Cera Dura', 'Égide do Crepúsculo'],
  elmo: ['Capuz de Couro', 'Elmo Amassado', 'Elmo de Sentinela', 'Elmo de Vela', 'Elmo do Ocaso'],
  peito: ['Gibão Gasto', 'Cota Enferrujada', 'Couraça de Sentinela', 'Couraça Fumegante', 'Peitoral da Vigília'],
  calcas: ['Calças de Lona', 'Grevas Remendadas', 'Grevas de Sentinela', 'Grevas de Cinza', 'Grevas do Ocaso'],
  luvas: ['Luvas de Lavrador', 'Manoplas Rachadas', 'Manoplas de Sentinela', 'Manoplas de Brasa', 'Manoplas da Vigília'],
  botas: ['Botas Furadas', 'Botas de Ronda', 'Botas de Sentinela', 'Botas de Turfa', 'Botas do Ocaso'],
  amuleto: ['Cordão de Osso', 'Amuleto de Cinza', 'Relicário Rachado', 'Pingente de Vela', 'Lasca do Sol'],
  anel: ['Anel de Ferro', 'Anel de Brasa', 'Aro de Sentinela', 'Anel de Cera', 'Anel do Crepúsculo'],
};
const RARIDADES = {
  Comum: { cor: '#9a9aa3', mult: 1.0, afixos: [0, 0], venda: 1 },
  Marcado: { cor: '#4aa3ff', mult: 1.1, afixos: [1, 2], venda: 3 },
};
// Afixos possíveis (valor escala com o nível do item)
const AFIXOS = [
  { id: 'For', nome: 'Força', valor: n => Math.max(1, Math.round(1 + n * 0.15)), fmt: v => `+${v} Força` },
  { id: 'Des', nome: 'Destreza', valor: n => Math.max(1, Math.round(1 + n * 0.15)), fmt: v => `+${v} Destreza` },
  { id: 'Vig', nome: 'Vigor', valor: n => Math.max(1, Math.round(1 + n * 0.15)), fmt: v => `+${v} Vigor` },
  { id: 'vida', nome: 'Vida', valor: n => Math.round(8 + n * 2), fmt: v => `+${v} Vida` },
  { id: 'crit', nome: 'Crítico', valor: n => Math.round((1 + Math.random() * 2) * 10) / 10, fmt: v => `+${v}% crítico` },
  { id: 'atkp', nome: 'Ataque', valor: n => Math.round(3 + Math.random() * 3), fmt: v => `+${v}% ataque` },
];
const CHANCE_MARCADO = { Comum: 0.22, Elite: 0.4, Chefe: 1.0 };

// Refino +1 a +5 com Pedra de Têmpera (GDD, escopo do MVP)
const REFINO = {
  max: 5,
  chance: [1, 1, 1, 0.85, 0.70],     // chance de ir pra +1, +2, +3, +4, +5
  bonus_por_nivel: 0.06,              // +6% no status base por nível de refino
  custo_brasas: (item, alvo) => Math.round((40 + item.nivel * 15) * alvo),
};

const POCAO_PRECO = nivel => 15 + nivel * 3;
