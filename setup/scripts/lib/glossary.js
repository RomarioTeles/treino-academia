/**
 * Dicionários de valores categóricos (en -> pt-BR) e correções de terminologia de musculação.
 *
 * Valores categóricos NUNCA passam por tradução automática: se aparecer um valor que
 * não está aqui, ele é reportado como pendente (sem inventar tradução).
 *
 * Decisões de vocabulário:
 *  - "waist" (parte do corpo) -> "Abdômen"; "abdominals" (músculo) -> "Abdominais".
 *  - "cable" -> "Polia" (termo usual nas academias brasileiras).
 *  - "lower legs" -> "Parte inferior das pernas" (a fonte agrupa panturrilha e tibial).
 */

export const BODY_PARTS = {
  back: 'Costas',
  cardio: 'Cardio',
  chest: 'Peito',
  'lower arms': 'Antebraços',
  'lower legs': 'Parte inferior das pernas',
  neck: 'Pescoço',
  shoulders: 'Ombros',
  'upper arms': 'Braços',
  'upper legs': 'Coxas',
  waist: 'Abdômen',
};

export const MUSCLES = {
  abdominals: 'Abdominais',
  abductors: 'Abdutores',
  adductors: 'Adutores',
  'ankle stabilizers': 'Estabilizadores do tornozelo',
  ankles: 'Tornozelos',
  back: 'Costas',
  biceps: 'Bíceps',
  brachialis: 'Braquial',
  calves: 'Panturrilhas',
  'cardiovascular system': 'Sistema cardiovascular',
  core: 'Core',
  deltoids: 'Deltoide',
  'erector spinae': 'Eretores da espinha',
  feet: 'Pés',
  forearms: 'Antebraços',
  glutes: 'Glúteos',
  'grip muscles': 'Músculos da pegada',
  hamstrings: 'Posterior de coxa',
  hands: 'Mãos',
  'hip flexors': 'Flexores do quadril',
  'latissimus dorsi': 'Latíssimo do dorso',
  'levator scapulae': 'Elevador da escápula',
  obliques: 'Oblíquos',
  pectorals: 'Peitoral',
  quadriceps: 'Quadríceps',
  'rear deltoids': 'Deltoide posterior',
  rhomboids: 'Romboides',
  'rotator cuff': 'Manguito rotador',
  'serratus anterior': 'Serrátil anterior',
  soleus: 'Sóleo',
  sternocleidomastoid: 'Esternocleidomastóideo',
  'tibialis anterior': 'Tibial anterior',
  trapezius: 'Trapézio',
  triceps: 'Tríceps',
  'upper back': 'Parte superior das costas',
  'wrist extensors': 'Extensores do punho',
  'wrist flexors': 'Flexores do punho',
  wrists: 'Punhos',
};

export const EQUIPMENT = {
  'ab wheel': 'Roda abdominal',
  assisted: 'Assistido',
  barbell: 'Barra',
  bodyweight: 'Peso corporal',
  'bosu ball': 'Bosu',
  cable: 'Polia',
  dumbbell: 'Halter',
  'elliptical machine': 'Elíptico',
  'EZ bar': 'Barra EZ',
  hammer: 'Máquina Hammer',
  kettlebell: 'Kettlebell',
  'leverage machine': 'Máquina de alavanca',
  'medicine ball': 'Medicine ball',
  'olympic barbell': 'Barra olímpica',
  'resistance band': 'Faixa elástica',
  roller: 'Rolo',
  rope: 'Corda',
  'ski ergometer': 'Ergômetro de esqui',
  'sled machine': 'Máquina de trenó',
  'smith machine': 'Máquina Smith',
  'stability ball': 'Bola suíça',
  'stationary bike': 'Bicicleta ergométrica',
  'stepmill machine': 'Máquina stepmill',
  'suspension trainer': 'Fitas de suspensão',
  'tennis ball': 'Bola de tênis',
  tire: 'Pneu',
  towel: 'Toalha',
  'trap bar': 'Barra hexagonal',
  'upper body ergometer': 'Ergômetro de membros superiores',
  weighted: 'Com carga',
};

/** Busca insensível a maiúsculas/minúsculas e espaços extras. */
export function lookupCategory(dictionary, value) {
  if (typeof value !== 'string') return undefined;
  const key = value.trim().toLowerCase().replace(/\s+/g, ' ');
  for (const [source, target] of Object.entries(dictionary)) {
    if (source.toLowerCase() === key) return target;
  }
  return undefined;
}

/**
 * Correções aplicadas após a tradução automática (termos que o tradutor deixa em inglês
 * ou traduz de forma literal). Lista curta e conservadora.
 */
const TERM_FIXES = [
  [/\bsmith machine\b/gi, 'máquina Smith'],
  [/\bsmith\b/gi, 'Smith'],
  [/\bbarbells\b/gi, 'barras'],
  [/\bbarbell\b/gi, 'barra'],
  [/\bdumbbells\b/gi, 'halteres'],
  [/\bdumbbell\b/gi, 'haltere'],
  [/\bez[- ]?bar\b/gi, 'barra EZ'],
  [/\b(com|no) cabos?\b/gi, 'na polia'],
  [/\bpolias do cabo\b/gi, 'polias'],
];

/** Palavras em inglês que, se sobrarem na saída, indicam tradução suspeita para revisão. */
export const SUSPECT_ENGLISH = /\b(the|your|with|and|until|then|barbell|dumbbell|cable|squeeze)\b/i;

/** Traduções literais comuns que costumam indicar erro de contexto (ex.: "cable" -> "cabo"). */
export const SUSPECT_LITERAL = /(^|[^\p{L}])(cabos?|empurrador)([^\p{L}]|$)/iu;

export function applyTermFixes(text) {
  return TERM_FIXES.reduce((acc, [pattern, replacement]) => acc.replace(pattern, replacement), text);
}
