// =====================================================================
// Arte provisória (pixel art 16x16 gerada no código).
// Pra trocar por arte de verdade: salve um PNG em assets/sprites/<id>.png
// (ex.: assets/sprites/heroi-vigia.png). Se o arquivo existir, o jogo usa
// ele; se não existir, usa o desenho provisório daqui.
// =====================================================================
const MOLDES = {
  heroi: ['................', '......KKKK......', '.....KSSSSK.....', '.....KSEESK..KK.', '.....KSSSSK.KAAK',
    '......KKKK..KAAK', '....KRRRRRRK.KH.', '...KMMRRRRMMKKH.', '...KM.RCCR.MK.H.', '...KM.RRRR.MKKH.',
    '...KK.MMMM.KK.H.', '......M..M......', '.....KM..MK.....', '.....KM..MK.....', '....KKK..KKK....', '................'],
  fera: ['................', '................', '................', '.KK.............', 'KEBK............',
    'KBBBKKKKKKKK....', '.KBBBBBBBBBBK...', '..KBBBBBBBBBBK.K', '..KBBDDBBBBBBKK.', '...KBBBBBBBBK...',
    '...KB.KB.KB.KB..', '...KB.KB.KB.KB..', '...KK.KK.KK.KK..', '................', '................', '................'],
  humano: ['................', '......KKKK......', '.....KBBBBK.....', '.....KEBBEK.....', '.....KBBBBK.....',
    '......KKKK......', '....KDDDDDDK....', '...KBDDDDDDBK...', '...KB.DDDD.BK...', '...KB.DDDD.BK...',
    '...KK.DDDD.KK...', '......D..D......', '......D..D......', '.....KD..DK.....', '.....KK..KK.....', '................'],
  aranha: ['................', '................', '................', '....K......K....', '...K.K....K.K...',
    '..K...KKKK...K..', '.....KBBBBK.....', '..KKKBEBBEBKKK..', '.K..KBBBBBBK..K.', '....KBBDDBBK....',
    '..KKKBBBBBBKKK..', '.K...KBBBBK...K.', '.....K.KK.K.....', '....K......K....', '................', '................'],
  chefe: ['.......DD.......', '......DCCD......', '.....DCCCCD.....', '.....KKKKKK.....', '....KBBBBBBK....',
    '....KBEBBEBK....', '....KBBBBBBK....', '.....KKKKKK.....', '...KDDDDDDDDK...', '..KBDDDCCDDDBK..',
    '..KB.DDCCDD.BK..', '..KB.DDDDDD.BK..', '..KK.DDDDDD.KK..', '.....DDDDDD.....', '....KDDDDDDK....', '....KKKKKKKK....'],
};
const ARTE = {
  'heroi-vigia': ['heroi', { S: '#7b7f8c', E: '#ffb347', R: '#8e1b1b', M: '#555a66', C: '#ff8c1a', A: '#a9adb8', H: '#6b4423' }],
  'rato-de-brasa': ['fera', { B: '#6b4a3a', E: '#ff8c1a', D: '#ff5a1f' }],
  'espantalho-oco': ['humano', { B: '#c9a45c', E: '#ff8c1a', D: '#5c4a2e' }],
  'lobo-fuligem': ['fera', { B: '#2e2b33', E: '#ff3b3b', D: '#55505e' }],
  'aranha-lanterna': ['aranha', { B: '#3b2f4a', E: '#ffd34d', D: '#ffb347' }],
  'cervo-espectral': ['fera', { B: '#9fb8c9', E: '#e8fbff', D: '#cfe6f2' }],
  'druida-murcho': ['humano', { B: '#5d6b3a', E: '#c6ff4d', D: '#3f4a24' }],
  'ossudo-acorrentado': ['humano', { B: '#d9d2c1', E: '#ff3b3b', D: '#7a7466' }],
  'carnical-de-cera': ['humano', { B: '#e9dcb0', E: '#ff8c1a', D: '#b59d5a' }],
  'sacerdote-sem-rosto': ['humano', { B: '#1d1a24', E: '#1d1a24', D: '#5a1a2e' }],
  'npc-ferreiro': ['humano', { B: '#c98b5a', E: '#2a1a12', D: '#4a3a30' }],
  'npc-mercadora': ['humano', { B: '#d9a982', E: '#2a1a12', D: '#2f6b4a' }],
  'npc-guarda': ['heroi', { S: '#9aa0ad', E: '#2a1a12', R: '#2e3f6b', M: '#6b7080', C: '#ffd34d', A: '#c9ccd4', H: '#6b4423' }],
  'bispo-de-cera': ['chefe', { B: '#efe3bd', E: '#ff5a1f', D: '#6e1e2e', C: '#ffd34d' }],
};

function desenhoProvisorio(id) {
  const [molde, pal] = ARTE[id] || ARTE['rato-de-brasa'];
  const cores = { K: '#120d16', ...pal };
  const paths = {};
  MOLDES[molde].forEach((linha, y) => {
    for (let x = 0; x < linha.length;) {
      const c = linha[x];
      if (c === '.') { x++; continue; }
      let n = 1; while (linha[x + n] === c) n++;
      (paths[cores[c]] = paths[cores[c]] || []).push(`M${x} ${y}h${n}v1h-${n}z`);
      x += n;
    }
  });
  const corpo = Object.entries(paths).map(([cor, d]) => `<path fill="${cor}" d="${d.join('')}"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" shape-rendering="crispEdges">${corpo}</svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

// Resolve cada sprite uma vez: PNG em assets/sprites se existir, senão o provisório.
const SPRITES = {};
for (const id in ARTE) {
  SPRITES[id] = desenhoProvisorio(id);
  const img = new Image();
  img.onload = () => { SPRITES[id] = img.src; document.querySelectorAll(`img[data-sprite="${id}"]`).forEach(e => e.src = img.src); };
  img.src = `assets/sprites/${id}.png`;
}
function sprite(id) { return SPRITES[id] || desenhoProvisorio(id); }
