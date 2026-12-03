/**
 * Constrói o nome do exercício em pt-BR a partir do nome original em inglês, usando
 * nomenclatura de academia no Brasil ("dumbbell incline bench press" -> "Supino inclinado com halteres").
 *
 * Só retorna um nome quando TODAS as palavras do original foram reconhecidas e há exatamente
 * um movimento base. Caso contrário retorna null e o nome traduzido automaticamente é mantido
 * (com correções de texto). Assim o construtor nunca descarta informação do nome original.
 */

// Movimentos base: g = gênero do substantivo (concordância dos adjetivos); lower = membro inferior.
const BASES = {
  'bench press': { pt: 'Supino', g: 'm' },
  'chest press': { pt: 'Supino', g: 'm' },
  'floor press': { pt: 'Supino no chão', g: 'm' },
  'close grip bench press': { pt: 'Supino fechado', g: 'm' },
  'military press': { pt: 'Desenvolvimento militar', g: 'm' },
  'shoulder press': { pt: 'Desenvolvimento', g: 'm' },
  'overhead press': { pt: 'Desenvolvimento', g: 'm' },
  'arnold press': { pt: 'Desenvolvimento Arnold', g: 'm' },
  'push press': { pt: 'Push press', g: 'm' },
  'leg press': { pt: 'Leg press', g: 'm', lower: true },
  curl: { pt: 'Rosca', g: 'f' },
  'biceps curl': { pt: 'Rosca bíceps', g: 'f' },
  'hammer curl': { pt: 'Rosca martelo', g: 'f' },
  'cross body hammer curl': { pt: 'Rosca martelo cruzada', g: 'f' },
  'concentration curl': { pt: 'Rosca concentrada', g: 'f' },
  'preacher curl': { pt: 'Rosca Scott', g: 'f' },
  'reverse curl': { pt: 'Rosca inversa', g: 'f' },
  'reverse grip curl': { pt: 'Rosca inversa', g: 'f' },
  'wrist curl': { pt: 'Rosca de punho', g: 'f' },
  'reverse wrist curl': { pt: 'Rosca de punho inversa', g: 'f' },
  'spider curl': { pt: 'Rosca spider', g: 'f' },
  'drag curl': { pt: 'Rosca drag', g: 'f' },
  'zottman curl': { pt: 'Rosca Zottman', g: 'f' },
  'lying leg curl': { pt: 'Mesa flexora', g: 'f', lower: true },
  'seated leg curl': { pt: 'Cadeira flexora', g: 'f', lower: true },
  'standing leg curl': { pt: 'Flexora em pé', g: 'f', lower: true },
  'leg curl': { pt: 'Flexão de pernas', g: 'f', lower: true },
  'leg extension': { pt: 'Cadeira extensora', g: 'f', lower: true },
  'lateral raise': { pt: 'Elevação lateral', g: 'f' },
  'side lateral raise': { pt: 'Elevação lateral', g: 'f' },
  'front raise': { pt: 'Elevação frontal', g: 'f' },
  'rear lateral raise': { pt: 'Crucifixo inverso', g: 'm' },
  'rear delt raise': { pt: 'Crucifixo inverso', g: 'm' },
  'rear delt fly': { pt: 'Crucifixo inverso', g: 'm' },
  'reverse fly': { pt: 'Crucifixo inverso', g: 'm' },
  fly: { pt: 'Crucifixo', g: 'm' },
  'chest fly': { pt: 'Crucifixo', g: 'm' },
  crossover: { pt: 'Crossover', g: 'm' },
  'pec deck': { pt: 'Voador', g: 'm' },
  pullover: { pt: 'Pullover', g: 'm' },
  'calf raise': { pt: 'Elevação de panturrilha', g: 'f', lower: true },
  'leg raise': { pt: 'Elevação de pernas', g: 'f' },
  'knee raise': { pt: 'Elevação de joelhos', g: 'f' },
  'hip raise': { pt: 'Elevação de quadril', g: 'f', lower: true },
  'upright row': { pt: 'Remada alta', g: 'f' },
  'bent over row': { pt: 'Remada curvada', g: 'f' },
  'seated row': { pt: 'Remada sentada', g: 'f', posture: true },
  't bar row': { pt: 'Remada cavalinho', g: 'f' },
  'pendlay row': { pt: 'Remada Pendlay', g: 'f' },
  'inverted row': { pt: 'Remada invertida', g: 'f' },
  row: { pt: 'Remada', g: 'f' },
  'lat pulldown': { pt: 'Puxada alta', g: 'f' },
  pulldown: { pt: 'Puxada alta', g: 'f' },
  'pull up': { pt: 'Barra fixa', g: 'f' },
  'chin up': { pt: 'Barra fixa supinada', g: 'f' },
  'triceps pushdown': { pt: 'Tríceps pulley', g: 'm', impliesCable: true },
  pushdown: { pt: 'Tríceps pulley', g: 'm', impliesCable: true },
  'triceps extension': { pt: 'Extensão de tríceps', g: 'f' },
  'lying triceps extension': { pt: 'Tríceps testa', g: 'm', posture: true },
  'overhead triceps extension': { pt: 'Tríceps francês', g: 'm' },
  'skull crusher': { pt: 'Tríceps testa', g: 'm' },
  skullcrusher: { pt: 'Tríceps testa', g: 'm' },
  'triceps kickback': { pt: 'Tríceps coice', g: 'm' },
  kickback: { pt: 'Tríceps coice', g: 'm' },
  'glute kickback': { pt: 'Coice para glúteo', g: 'm', lower: true },
  dip: { pt: 'Mergulho', g: 'm' },
  'chest dip': { pt: 'Mergulho para peitoral', g: 'm' },
  'triceps dip': { pt: 'Mergulho para tríceps', g: 'm' },
  'bench dip': { pt: 'Mergulho no banco', g: 'm' },
  'push up': { pt: 'Flexão de braço', g: 'f' },
  'close grip push up': { pt: 'Flexão de braço fechada', g: 'f' },
  'diamond push up': { pt: 'Flexão diamante', g: 'f' },
  squat: { pt: 'Agachamento', g: 'm', lower: true },
  'front squat': { pt: 'Agachamento frontal', g: 'm', lower: true },
  'goblet squat': { pt: 'Agachamento goblet', g: 'm', lower: true },
  'sumo squat': { pt: 'Agachamento sumô', g: 'm', lower: true },
  'hack squat': { pt: 'Agachamento hack', g: 'm', lower: true },
  'split squat': { pt: 'Afundo estático', g: 'm', lower: true },
  'bulgarian split squat': { pt: 'Agachamento búlgaro', g: 'm', lower: true },
  'full squat': { pt: 'Agachamento completo', g: 'm', lower: true },
  'jump squat': { pt: 'Agachamento com salto', g: 'm', lower: true },
  'overhead squat': { pt: 'Agachamento overhead', g: 'm', lower: true },
  'box squat': { pt: 'Agachamento no caixote', g: 'm', lower: true },
  'pistol squat': { pt: 'Agachamento pistola', g: 'm', lower: true },
  'sissy squat': { pt: 'Agachamento sissy', g: 'm', lower: true },
  lunge: { pt: 'Afundo', g: 'm', lower: true },
  'walking lunge': { pt: 'Afundo caminhando', g: 'm', lower: true },
  'reverse lunge': { pt: 'Afundo reverso', g: 'm', lower: true },
  'lateral lunge': { pt: 'Afundo lateral', g: 'm', lower: true },
  'side lunge': { pt: 'Afundo lateral', g: 'm', lower: true },
  'curtsey lunge': { pt: 'Afundo cruzado', g: 'm', lower: true },
  deadlift: { pt: 'Levantamento terra', g: 'm', lower: true },
  'romanian deadlift': { pt: 'Levantamento terra romeno', g: 'm', lower: true },
  'stiff leg deadlift': { pt: 'Stiff', g: 'm', lower: true },
  'straight leg deadlift': { pt: 'Stiff', g: 'm', lower: true },
  'sumo deadlift': { pt: 'Levantamento terra sumô', g: 'm', lower: true },
  'good morning': { pt: 'Bom-dia', g: 'm', lower: true },
  'hip thrust': { pt: 'Elevação pélvica', g: 'f', lower: true },
  'glute bridge': { pt: 'Ponte de glúteo', g: 'f', lower: true },
  bridge: { pt: 'Ponte', g: 'f', lower: true },
  shrug: { pt: 'Encolhimento de ombros', g: 'm' },
  crunch: { pt: 'Abdominal', g: 'm' },
  'reverse crunch': { pt: 'Abdominal reverso', g: 'm' },
  'bicycle crunch': { pt: 'Abdominal bicicleta', g: 'm' },
  'oblique crunch': { pt: 'Abdominal oblíquo', g: 'm' },
  'side crunch': { pt: 'Abdominal oblíquo', g: 'm' },
  'sit up': { pt: 'Abdominal completo', g: 'm' },
  'v up': { pt: 'Abdominal canivete', g: 'm' },
  'russian twist': { pt: 'Rotação russa', g: 'f' },
  twist: { pt: 'Rotação de tronco', g: 'f' },
  'side bend': { pt: 'Flexão lateral de tronco', g: 'f' },
  plank: { pt: 'Prancha', g: 'f' },
  'side plank': { pt: 'Prancha lateral', g: 'f' },
  'mountain climber': { pt: 'Escalador', g: 'm' },
  burpee: { pt: 'Burpee', g: 'm' },
  'jumping jack': { pt: 'Polichinelo', g: 'm' },
  superman: { pt: 'Super-homem', g: 'm' },
  'back extension': { pt: 'Extensão lombar', g: 'f' },
  hyperextension: { pt: 'Hiperextensão lombar', g: 'f' },
  'reverse hyperextension': { pt: 'Hiperextensão reversa', g: 'f' },
  'hip abduction': { pt: 'Abdução de quadril', g: 'f', lower: true },
  'hip adduction': { pt: 'Adução de quadril', g: 'f', lower: true },
  'step up': { pt: 'Step-up', g: 'm', lower: true },
  'farmers walk': { pt: 'Caminhada do fazendeiro', g: 'f' },
  'face pull': { pt: 'Face pull', g: 'm' },
  'pallof press': { pt: 'Pallof press', g: 'm' },
  thruster: { pt: 'Thruster', g: 'm', lower: true },
  swing: { pt: 'Swing', g: 'm', lower: true },
  'box jump': { pt: 'Salto no caixote', g: 'm', lower: true },
};

/** Adjetivos que concordam com o gênero do movimento. */
const ADJECTIVES = {
  flat: { m: 'reto', f: 'reta', order: 1 },
  incline: { m: 'inclinado', f: 'inclinada', order: 1 },
  decline: { m: 'declinado', f: 'declinada', order: 1 },
  reverse: { m: 'inverso', f: 'inversa', order: 2 },
  'cross body': { m: 'cruzado', f: 'cruzada', order: 3 },
  alternate: { m: 'alternado', f: 'alternada', order: 5 },
  alternating: { m: 'alternado', f: 'alternada', order: 5 },
  assisted: { m: 'assistido', f: 'assistida', order: 7 },
  hanging: { m: 'suspenso', f: 'suspensa', order: 8 },
  isometric: { m: 'isométrico', f: 'isométrica', order: 9 },
};

/** Membro único: "unilateral" (o tratamento de perna/braço depende do movimento). */
const UNILATERAL = {
  'single arm': 'arm', 'one arm': 'arm', 'single leg': 'leg', 'one leg': 'leg', 'single legged': 'leg', unilateral: 'any',
};

/** Posição do praticante (invariável, como é usual nos nomes: "Rosca alternada sentado"). */
const POSTURES = {
  seated: 'sentado', sitting: 'sentado', standing: 'em pé', lying: 'deitado', supine: 'deitado',
  prone: 'deitado de bruços', kneeling: 'ajoelhado', 'side lying': 'deitado de lado',
};

/** Complementos de posição/trajetória. */
const PHRASES = {
  overhead: 'acima da cabeça', 'behind neck': 'por trás da nuca', 'behind the neck': 'por trás da nuca',
  'behind head': 'por trás da nuca', '45°': 'a 45°', '45 degree': 'a 45°', '45 degrees': 'a 45°',
  walking: 'caminhando', weighted: 'com carga', twisting: 'com rotação', jump: 'com salto',
  'bent over': 'curvado',
};

/** Movimentos em que "reverse" indica a pegada (supino, desenvolvimento, puxadas, remadas). */
const REVERSE_MEANS_GRIP = /^(Supino|Desenvolvimento|Puxada|Remada|Barra fixa|Tríceps|Extensão de tríceps|Mergulho)/;

/** Forma consagrada quando o movimento aparece com uma postura específica. */
const POSTURE_FORMS = { 'Remada|sentado': 'Remada sentada' };

/** Pegadas. "wide"/"close" sem "grip" viram base (pés) em movimentos de membro inferior. */
const GRIPS = {
  'close grip': 'fechada', 'narrow grip': 'fechada', 'wide grip': 'aberta', 'reverse grip': 'invertida',
  underhand: 'supinada', 'underhand grip': 'supinada', 'supinated grip': 'supinada', supinated: 'supinada',
  overhand: 'pronada', 'overhand grip': 'pronada', 'pronated grip': 'pronada', pronated: 'pronada',
  'pronate grip': 'pronada', 'neutral grip': 'neutra', 'parallel grip': 'neutra', 'palms in': 'neutra',
  'palm in': 'neutra', 'mixed grip': 'mista', wide: 'aberta', close: 'fechada', narrow: 'fechada',
};

/** Equipamentos/superfícies. kind = instrumento (vem primeiro) ou superfície. */
const EQUIPMENT = {
  dumbbell: { kind: 'tool', pt: 'com halteres', single: 'com halter' },
  barbell: { kind: 'tool', pt: 'com barra' },
  'olympic barbell': { kind: 'tool', pt: 'com barra olímpica' },
  'ez bar': { kind: 'tool', pt: 'com barra EZ' },
  'ez barbell': { kind: 'tool', pt: 'com barra EZ' },
  'ez curl bar': { kind: 'tool', pt: 'com barra EZ' },
  'sz bar': { kind: 'tool', pt: 'com barra EZ' },
  'trap bar': { kind: 'tool', pt: 'com barra hexagonal' },
  cable: { kind: 'tool', pt: 'na polia' },
  'high pulley': { kind: 'tool', pt: 'na polia alta' },
  'cable high pulley': { kind: 'tool', pt: 'na polia alta' },
  'low pulley': { kind: 'tool', pt: 'na polia baixa' },
  'cable low pulley': { kind: 'tool', pt: 'na polia baixa' },
  smith: { kind: 'tool', pt: 'no Smith' },
  'smith machine': { kind: 'tool', pt: 'no Smith' },
  machine: { kind: 'tool', pt: 'na máquina' },
  lever: { kind: 'tool', pt: 'na máquina' },
  'leverage machine': { kind: 'tool', pt: 'na máquina' },
  'lever machine': { kind: 'tool', pt: 'na máquina' },
  kettlebell: { kind: 'tool', pt: 'com kettlebell' },
  band: { kind: 'tool', pt: 'com elástico' },
  'resistance band': { kind: 'tool', pt: 'com elástico' },
  'medicine ball': { kind: 'tool', pt: 'com medicine ball' },
  rope: { kind: 'tool', pt: 'com corda' },
  'rope attachment': { kind: 'tool', pt: 'com corda' },
  'v bar': { kind: 'tool', pt: 'com barra V' },
  towel: { kind: 'tool', pt: 'com toalha' },
  'suspension trainer': { kind: 'tool', pt: 'com fitas de suspensão' },
  landmine: { kind: 'tool', pt: 'no landmine' },
  'weight plate': { kind: 'tool', pt: 'com anilha' },
  plate: { kind: 'tool', pt: 'com anilha' },
  'stability ball': { kind: 'surface', pt: 'na bola suíça' },
  'exercise ball': { kind: 'surface', pt: 'na bola suíça' },
  'swiss ball': { kind: 'surface', pt: 'na bola suíça' },
  bosu: { kind: 'surface', pt: 'no bosu' },
  'bosu ball': { kind: 'surface', pt: 'no bosu' },
  bench: { kind: 'surface', pt: 'no banco' },
  'flat bench': { kind: 'surface', pt: 'no banco reto' },
  'incline bench': { kind: 'surface', pt: 'no banco inclinado' },
  'decline bench': { kind: 'surface', pt: 'no banco declinado' },
  floor: { kind: 'surface', pt: 'no chão' },
  wall: { kind: 'surface', pt: 'na parede' },
  box: { kind: 'surface', pt: 'no caixote' },
  chair: { kind: 'surface', pt: 'na cadeira' },
  'parallel bars': { kind: 'surface', pt: 'nas paralelas' },
  'pull up bar': { kind: 'surface', pt: 'na barra fixa' },
  bodyweight: { kind: 'omit' },
  sled: { kind: 'omit-if', with: ['Leg press', 'Agachamento hack', 'Elevação de panturrilha'] },
};

/** Palavras de ligação sem conteúdo. */
const SKIP = new Set(['on', 'with', 'the', 'a', 'an', 'using', 'of', 'in', 'attachment', 'two arm']);

const PLURALS = {
  curls: 'curl', raises: 'raise', dips: 'dip', squats: 'squat', lunges: 'lunge', crunches: 'crunch', rows: 'row',
  shrugs: 'shrug', presses: 'press', kickbacks: 'kickback', dumbbells: 'dumbbell', extensions: 'extension',
  flyes: 'fly', flys: 'fly', flies: 'fly', pullovers: 'pullover', deadlifts: 'deadlift', pulldowns: 'pulldown',
  pushdowns: 'pushdown', bridges: 'bridge', planks: 'plank', burpees: 'burpee', swings: 'swing', thrusters: 'thruster',
  'sit ups': 'sit up', 'push ups': 'push up', 'pull ups': 'pull up', 'chin ups': 'chin up', 'step ups': 'step up',
  'v ups': 'v up', jacks: 'jack', climbers: 'climber', kettlebells: 'kettlebell', bands: 'band', cables: 'cable',
};

function normalize(original) {
  let s = original.toLowerCase()
    .replace(/[()[\],]/g, ' ')
    .replace(/(\d+)\s*°/g, '$1°')
    .replace(/[-_/]/g, ' ')
    .replace(/\b(push|pull|sit|chin|step|v)\s?ups?\b/g, '$1 up')
    .replace(/\bpushups?\b/g, 'push up').replace(/\bpullups?\b/g, 'pull up').replace(/\bsitups?\b/g, 'sit up')
    .replace(/\bchinups?\b/g, 'chin up').replace(/\bskull crushers?\b/g, 'skull crusher')
    .replace(/\s+/g, ' ').trim();
  for (const [plural, singular] of Object.entries(PLURALS)) s = s.replace(new RegExp(`\\b${plural}\\b`, 'g'), singular);
  return s.split(' ').filter(Boolean);
}

/** Procura a maior expressão do dicionário começando em `i`. */
function longestMatch(tokens, i, dict) {
  for (let len = Math.min(5, tokens.length - i); len >= 1; len--) {
    const phrase = tokens.slice(i, i + len).join(' ');
    if (Object.prototype.hasOwnProperty.call(dict, phrase)) return { phrase, len };
  }
  return null;
}

const CATEGORIES = [
  ['equip', EQUIPMENT], ['grip', GRIPS], ['uni', UNILATERAL], ['posture', POSTURES], ['adj', ADJECTIVES],
  ['phrase', PHRASES],
];

/**
 * @returns {{ name: string } | { name: null, reason: string, unknown?: string[] }}
 */
export function buildName(original) {
  if (!original || /\band\b|\bto\b|\bplus\b/i.test(original)) return { name: null, reason: 'nome composto' };
  const tokens = normalize(original);

  // 1) Movimento base: maior expressão de BASES em qualquer posição (deve existir exatamente uma).
  let base = null;
  for (let i = 0; i < tokens.length; i++) {
    const m = longestMatch(tokens, i, BASES);
    if (m && (!base || m.len > base.len)) base = { ...m, at: i };
  }
  if (!base) return { name: null, reason: 'movimento não reconhecido' };
  const rest = [...tokens.slice(0, base.at), '|', ...tokens.slice(base.at + base.len)];
  const info = BASES[base.phrase];

  // 2) Demais termos.
  const found = { equip: [], grip: [], uni: [], posture: [], adj: [], phrase: [] };
  const unknown = [];
  for (let i = 0; i < rest.length;) {
    if (rest[i] === '|') { i++; continue; }
    let matched = false;
    for (const [cat, dict] of CATEGORIES) {
      const m = longestMatch(rest, i, dict);
      if (m && !rest.slice(i, i + m.len).includes('|')) {
        // "on a dumbbell" = apoiado sobre o halter, não "com halteres": não dá para compor com segurança.
        const onTool = rest[i - 1] === 'on' || (['a', 'the'].includes(rest[i - 1]) && rest[i - 2] === 'on');
        if (cat === 'equip' && EQUIPMENT[m.phrase].kind === 'tool' && onTool) {
          return { name: null, reason: `"on ${m.phrase}" (apoio sobre o equipamento)` };
        }
        found[cat].push(m.phrase);
        i += m.len;
        matched = true;
        break;
      }
    }
    if (matched) continue;
    const two = rest.slice(i, i + 2).join(' ');
    if (SKIP.has(two)) { i += 2; continue; }
    if (SKIP.has(rest[i])) { i++; continue; }
    if (BASES[rest[i]]) return { name: null, reason: 'mais de um movimento' };
    unknown.push(rest[i]);
    i++;
  }
  if (unknown.length) return { name: null, reason: 'termos não reconhecidos', unknown };
  if (found.grip.length > 1 || found.posture.length > 1) return { name: null, reason: 'termos conflitantes' };
  const uniKinds = new Set(found.uni.map((u) => UNILATERAL[u]));
  if (uniKinds.has('arm') && uniKinds.has('leg')) return { name: null, reason: 'braço e perna únicos' };

  // 3) Composição.
  if (found.adj.includes('reverse') && REVERSE_MEANS_GRIP.test(info.pt)) {
    found.adj = found.adj.filter((a) => a !== 'reverse');
    if (found.grip.length) return { name: null, reason: 'pegadas conflitantes' };
    found.grip.push('reverse grip');
  }
  let basePt = info.pt;
  let postureUsed = Boolean(info.posture);
  const postureForm = found.posture.length && POSTURE_FORMS[`${info.pt}|${POSTURES[found.posture[0]]}`];
  if (postureForm) { basePt = postureForm; postureUsed = true; }

  const parts = [basePt];
  const adjs = [...new Set(found.adj)].sort((a, b) => ADJECTIVES[a].order - ADJECTIVES[b].order);
  for (const a of adjs) {
    const word = ADJECTIVES[a][info.g];
    if (!info.pt.toLowerCase().includes(word)) parts.push(word);
  }
  const unilateral = found.uni.length > 0;
  const legOnly = uniKinds.has('leg');
  if (unilateral && (!legOnly || info.lower)) parts.push('unilateral');
  if (found.posture.length && !postureUsed) {
    const p = POSTURES[found.posture[0]];
    if (!info.pt.includes(p)) parts.push(p);
  }
  if (unilateral && legOnly && !info.lower) parts.push('apoiado em uma perna');
  for (const ph of new Set(found.phrase)) parts.push(PHRASES[ph]);

  const tools = []; const surfaces = [];
  for (const e of new Set(found.equip)) {
    const eq = EQUIPMENT[e];
    if (eq.kind === 'omit') continue;
    if (eq.kind === 'omit-if') {
      if (eq.with.includes(info.pt)) continue;
      return { name: null, reason: `equipamento "${e}" sem tradução nesse contexto` };
    }
    if (info.impliesCable && e === 'cable') continue; // "Tríceps pulley" já indica a polia
    const text = eq.single && uniKinds.has('arm') ? eq.single : eq.pt;
    (eq.kind === 'tool' ? tools : surfaces).push(text);
  }
  const uniqueTools = [...new Set(tools)];
  parts.push(...uniqueTools, ...new Set(surfaces));

  if (found.grip.length) {
    const g = GRIPS[found.grip[0]];
    const isStance = ['wide', 'close', 'narrow'].includes(found.grip[0]) && info.lower;
    const noun = isStance ? 'base' : 'pegada';
    const adj = isStance && g === 'fechada' ? 'fechada' : g;
    if (!info.pt.toLowerCase().includes(adj)) {
      const joiner = parts.slice(1).some((p) => p.startsWith('com ')) ? 'e' : 'com';
      parts.push(`${joiner} ${noun} ${adj}`);
    }
  }

  const name = parts.join(' ').replace(/\s+/g, ' ').trim();
  return { name: name.charAt(0).toUpperCase() + name.slice(1) };
}
