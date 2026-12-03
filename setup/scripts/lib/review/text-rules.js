/**
 * Regras de correção de texto em pt-BR (instruções e nomes traduzidos automaticamente).
 *
 * Todas as regras são idempotentes: aplicar duas vezes produz o mesmo resultado
 * (a saída de uma regra nunca volta a casar com ela). Isso permite reexecutar a revisão
 * sem degradar textos já corrigidos.
 */

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const keepCase = (source, target) => (source[0] === source[0].toUpperCase() ? cap(target) : target);

/** Partes do corpo/termos em que o possessivo ("seus pés") soa como tradução literal. */
const BODY_WORDS = [
  'pés', 'pé', 'mãos', 'mão', 'braços', 'braço', 'pernas', 'perna', 'joelhos', 'joelho', 'cotovelos', 'cotovelo',
  'quadris', 'quadril', 'ombros', 'ombro', 'costas', 'tronco', 'torso', 'corpo', 'cabeça', 'peito', 'punhos', 'punho',
  'pulsos', 'pulso', 'palmas', 'coluna', 'pescoço', 'abdômen', 'glúteos', 'calcanhares', 'calcanhar', 'tornozelos',
  'tornozelo', 'coxas', 'coxa', 'dedos', 'antebraços', 'antebraço', 'costelas', 'queixo', 'olhar', 'postura',
  'respiração', 'equilíbrio', 'pelve', 'pélvis', 'lombar', 'lados', 'lado', 'caixa torácica', 'base', 'posição',
  'bíceps', 'tríceps', 'músculos', 'omoplatas', 'escápulas', 'panturrilhas', 'isquiotibiais', 'quadríceps',
  'outra mão', 'outro braço', 'outra perna', 'outro pé', 'outro lado',
];
const BODY_ALT = BODY_WORDS.sort((a, b) => b.length - a.length).join('|');
const POSSESSIVE = new RegExp(
  `(^|[^\\p{L}])(?:(de|em|por|De|Em|Por) |(o|a|os|as|ao|aos|à|às|do|da|dos|das|no|na|nos|nas|pelo|pela|O|A|Os|As) )?(seu|sua|seus|suas|Seu|Sua|Seus|Suas) (${BODY_ALT})(?![\\p{L}])`,
  'gu',
);
const ARTICLE = { seu: 'o', sua: 'a', seus: 'os', suas: 'as' };
const CONTRACTION = {
  de: { o: 'do', a: 'da', os: 'dos', as: 'das' },
  em: { o: 'no', a: 'na', os: 'nos', as: 'nas' },
  por: { o: 'pelo', a: 'pela', os: 'pelos', as: 'pelas' },
};

function replacePossessives(text) {
  return text
    .replace(/\bna sua frente\b/g, 'à sua frente')
    .replace(POSSESSIVE, (whole, lead, prep, art, poss, noun) => {
      if (art) return `${lead}${art} ${noun}`; // "o seu corpo" -> "o corpo"; "ao seu lado" -> "ao lado"
      const article = ARTICLE[poss.toLowerCase()];
      if (prep) {
        const form = CONTRACTION[prep.toLowerCase()][article];
        return `${lead}${keepCase(prep, form)} ${noun}`;
      }
      return `${lead}${keepCase(poss, article)} ${noun}`;
    });
}

/** "dobrar" -> "flexionar" quando o objeto é uma articulação (até 3 palavras depois). */
const JOINT = '(?:joelhos?|cotovelos?|quadris|quadril)';
function bendToFlex(text) {
  return text
    .replace(/\b([Dd])obre(?:-se)? para (?:a )?frente (?:n[oa]s? )?(?:quadris|quadril|cintura)\b/g,
      (_, d) => `${d === 'D' ? 'I' : 'i'}ncline o tronco à frente a partir do quadril`)
    .replace(/\b(?:uma )?(?:pequena |leve |suave |ligeira )?(?:curva|dobra)(?: suave| leve| pequena| ligeira)? (?:n|d)os (cotovelos|joelhos)\b/g, 'uma leve flexão dos $1')
    .replace(new RegExp(`\\b([Dd])obr(e|ar|ando)(?=(?:\\s+[\\p{L}-]+){0,3}\\s+${JOINT}(?![\\p{L}]))`, 'gu'),
      (_, d, end) => `${d === 'D' ? 'F' : 'f'}lexion${end}`)
    .replace(new RegExp(`(${JOINT}) dobrad(o|os|a|as)(?![\\p{L}])`, 'gu'), '$1 flexionad$2')
    .replace(/\b(joelhos|cotovelos) macios\b/g, '$1 levemente flexionados')
    .replace(/\b(joelho|cotovelo) macio\b/g, '$1 levemente flexionado');
}

/** Imperativo no plural (tradutor) -> singular. Pares exatos, sem regra genérica arriscada. */
const PLURAL_IMPERATIVE = {
  Contraiam: 'Contraia', Segurem: 'Segure', Posicionem: 'Posicione', 'Acomodem-se': 'Acomode-se',
  Mantenham: 'Mantenha', Evitem: 'Evite', Coloquem: 'Coloque', Apertem: 'Aperte', Abaixem: 'Abaixe',
  Encostem: 'Encoste', Dobrem: 'Dobre', Pressionem: 'Pressione', Puxem: 'Puxe', 'Deitem-se': 'Deite-se',
  'Sentem-se': 'Sente-se', Fiquem: 'Fique', Estendam: 'Estenda', Girem: 'Gire', Empurrem: 'Empurre',
  Voltem: 'Volte', Levantem: 'Levante', 'Levantem-se': 'Levante-se', Segurem_: 'Segure', Abram: 'Abra',
  Tragam: 'Traga', Deixem: 'Deixe', Comecem: 'Comece', Desçam: 'Desça', Subam: 'Suba', Flexionem: 'Flexione',
};
/**
 * Só converte quando a frase COMEÇA com imperativo no plural. No meio da frase a mesma forma
 * costuma ser subjuntivo ("antes que os quadris levantem"), que não deve ser alterado.
 */
function singularImperative(text) {
  const entries = Object.entries(PLURAL_IMPERATIVE).filter(([p]) => !p.endsWith('_'));
  const first = text.match(/^[\p{L}-]+/u)?.[0];
  if (!first || !entries.some(([p]) => p === first)) return text;
  let out = text;
  for (const [plural, singular] of entries) {
    const lower = plural.charAt(0).toLowerCase() + plural.slice(1);
    const lowerSing = singular.charAt(0).toLowerCase() + singular.slice(1);
    out = out
      .replace(new RegExp(`^${plural}(?![\\p{L}-])`, 'u'), singular)
      // coordenação com o imperativo inicial: "... e segurem" / "...; mantenham"
      .replace(new RegExp(`((?:\\be|[,;]) )${lower}(?![\\p{L}-])`, 'gu'), `$1${lowerSing}`);
  }
  return out;
}

/** Correções pontuais de tradução literal em instruções. [regex, substituição] */
const INSTRUCTION_FIXES = [
  // "Stand ..." traduzido como "Levante-se" (que significa sair da posição sentada)
  [/^Levante-se e posicione\b/, 'Fique em pé e posicione'],
  [/^Levante e posicione\b/, 'Fique em pé e posicione'],
  [/^Levante-se com\b/, 'Fique em pé com'],
  [/^Levante-se na ponta dos pés\b/, 'Suba na ponta dos pés'],
  [/^(?:Suspender-se|Suspenda-se) d[eao]s?\b/, 'Pendure-se em'],
  [/^Pendure em\b/, 'Pendure-se em'],
  [/^Calma até\b/, 'Avance gradualmente até'],
  [/^Calma de volta\b/, 'Retorne devagar'],
  [/^Relaxe de volta\b/, 'Retorne devagar'],
  [/^Enfrente (o|a|os|as|um|uma)\b/, 'Fique de frente para $1'],
  [/^Fique e posicione\b/, 'Fique em pé e posicione'],
  [/^Comece por ficar de pé\b/, 'Comece em pé'],
  [/^Alcance (os|as|o|a|um|uma)\b/, 'Estenda $1'],
  [/^Ângulo (um|o) banco\b/, 'Ajuste $1 banco'],
  [/^(?:Coloque|Plante) os dois pés (?:sentados em|enquanto está sentado em) um banco\b/, 'Sente-se em um banco com os dois pés apoiados no chão'],
  [/\b(?:Aperte|Contraia) (?:seu|o) corte médio\b/g, 'Contraia a região abdominal'],
  [/\bcorte médio\b/g, 'região abdominal'],
  [/\bSegure (?:os|seus) cotovelos\b/g, 'Mantenha os cotovelos'],
  [/\bde cara para baixo\b/g, 'de bruços'],
  [/\bbanco plano\b/g, 'banco reto'],
  [/\bbola bola\b/g, 'bola'],
  [/\bum bar\b/g, 'uma barra'],
  [/\bposição (prancha|afundo|agachamento)\b/g, 'posição de $1'],
  [/\bo bezerro\b/g, 'a panturrilha'],
  [/\bbezerros\b/g, 'panturrilhas'],
  [/\b(?:em|nas) (?:suas )?armadilhas\b/g, 'sobre o trapézio'],
  [/\bo treinador de suspensão\b/g, 'as fitas de suspensão'],
  [/\bum treinador de suspensão\b/g, 'fitas de suspensão'],
  [/\bdo treinador de suspensão\b/g, 'das fitas de suspensão'],
  [/\bno treinador de suspensão\b/g, 'nas fitas de suspensão'],
  [/\b(?:perto|próximos?) (?:dos|de seus) lados\b/g, 'junto ao corpo'],
  [/\b(?:ao|no) nível do ombro\b/g, 'na altura dos ombros'],
  [/\bpés,? (?:com a |em )?largura dos ombros\b/g, 'pés afastados na largura dos ombros'],
  [/\bpés de ombros\b/g, 'pés afastados na largura dos ombros'],
  [/\bpés (?:com a |em )?largura do quadril\b/g, 'pés afastados na largura do quadril'],
  [/\bmãos,? (?:com a |em )?largura dos ombros\b/g, 'mãos afastadas na largura dos ombros'],
  [/\b(pés|joelhos),? largura (?:do )?quadril\b/g, '$1 afastados na largura do quadril'],
  [/\bpés,? largura (?:do |dos )?ombros?\b/g, 'pés afastados na largura dos ombros'],
  [/\bjoelhos,? largura (?:do |dos )?ombros?\b/g, 'joelhos afastados na largura dos ombros'],
  [/\bpés (?:na|de) largura dos ombros\b/g, 'pés afastados na largura dos ombros'],
  [/\bbolas? de remédio\b/g, 'medicine ball'],
  [/\bbola medicinal\b/g, 'medicine ball'],
  [/\bo halter pendurada\b/g, 'o halter pendurado'],
  [/\bbanco de declínio\b/g, 'banco declinado'],
  [/\bmáquina de alavancagem\b/g, 'máquina de alavanca'],
  [/\bpalmas se afastaram de você\b/g, 'palmas voltadas para a frente'],
  [/\bpalmas (voltadas|viradas) para vocês\b/g, 'palmas $1 para você'],
  [/\bem ponta dos pés\b/g, 'na ponta dos pés'],
  [/\b(ficar|fiquem|fique|permaneçam|sejam|estejam|estão) macios\b/g, '$1 levemente flexionados'],
  [/\bbraços macios\b/g, 'braços levemente flexionados'],
  [/\bempilhadas em cima uma da outra\b/g, 'sobrepostas'],
  [/\bempilhad(o|a|os|as)\b/g, 'alinhad$1'],
  [/\b(?:a|sua) bunda\b/g, 'o quadril'],
  [/\bbarra de armadilhas\b/g, 'barra hexagonal'],
  [/\bcom o ombro dos pés\b/g, 'com os pés afastados na largura dos ombros'],
  [/\baderência paralela\b/g, 'pegada neutra'],
  [/\bviajam\b/g, 'se movem'],
  [/\bviaja\b/g, 'se move'],
  [/\b(calcanhar|pé) aterrado\b/g, '$1 apoiado no chão'],
  [/\bpés aterrados\b/g, 'pés apoiados no chão'],
  [/\bTire sua bunda d(o|a)\b/g, 'Tire o quadril d$1'],
  [/\bposicione o ombro dos pés\b/g, 'posicione os pés afastados na largura dos ombros'],
  [/\bmáquina de roldana\b/g, 'polia'],
  [/^Dirija para cima\b/, 'Suba'],
  [/\bDirija\b/g, 'Impulsione'],
  [/\bdirigindo\b/g, 'levando'],
  [/^Terra com\b/, 'Aterrisse com'],
  [/^Pausa\b/, 'Faça uma pausa'],
  [/^Ângulo do banco\b/, 'Ajuste a inclinação do banco'],
  [/^Plantar os pés\b/, 'Apoie bem os pés'],
  [/^Quadrar\b/, 'Alinhe'],
  [/^Devagar (o|a|os|as)\b/, 'Desacelere $1'],
  [/^Tome (?:o )?seu lugar\b/, 'Posicione-se'],
  [/^Contrair\b/, 'Contraia'],
  [/\bSegure (o abdômen|os músculos do)/g, 'Contraia $1'],
  [/\bpé de chumbo\b/g, 'pé da frente'],
  [/\bpé dianteiro\b/g, 'pé da frente'],
  [/\benforcamento\b/g, 'suspensão'],
  [/\bpróximo elevador\b/g, 'próxima repetição'],
  [/\bseção média\b/g, 'região abdominal'],
  [/\bsob controle\b/g, 'com controle'],
  [/\bao invés de\b/g, 'em vez de'],
  [/\bAo invés de\b/g, 'Em vez de'],
  [/\bpés plantados no chão\b/g, 'pés apoiados no chão'],
  [/\bpés plantados\b/g, 'pés apoiados no chão'],
  [/\bplantad(o|a|os|as)\b/g, 'apoiad$1'],
  [/\bcom (?:os )?pés de largura de ombros?\b/g, 'com os pés afastados na largura dos ombros'],
  [/\bcom largura de ombros? dos pés\b/g, 'com os pés afastados na largura dos ombros'],
  [/\b(?:em|de) largura de ombros?\b/g, 'na largura dos ombros'],
  [/\baltura do ombro\b/g, 'altura dos ombros'],
  [/\blargura do ombro\b/g, 'largura dos ombros'],
  [/(^|\s)(na|da|pela|a) parte inferior das costas\b/g, '$1$2 lombar'],
  [/\bparte inferior das costas\b/g, 'lombar'],
  [/\bbolas? de (?:exercícios?|estabilidade)\b/gi, 'bola suíça'],
  [/\bbaile suíço\b/gi, 'bola suíça'],
  [/\bmud(?:e|ar|a) de lado quando a série pedir\b/g, 'troque de lado quando a série pedir'],
  [/, (troque de lado quando a série pedir)/g, '; $1'],
  [/, então /g, ' e depois '],
  [/, e depois /g, ' e depois '],
  // Terminologia padronizada
  [/\b([Hh])altere\b/g, '$1alter'],
  [/\bpulsos\b/g, 'punhos'],
  [/\bpulso\b/g, 'punho'],
  [/\bPulsos\b/g, 'Punhos'],
  [/\btorso\b/g, 'tronco'],
  [/\bTorso\b/g, 'Tronco'],
  [/\bpélvis\b/g, 'pelve'],
];

function applyList(text, list) {
  return list.reduce((acc, [re, rep]) => acc.replace(re, rep), text);
}

function tidyPunctuation(text) {
  let t = text.replace(/\s+/g, ' ').replace(/\s+([,.;:!?])/g, '$1').replace(/([,;])(?=\S)/g, '$1 ').trim();
  t = t.replace(/,{2,}/g, ',').replace(/\.{2,}/g, '.').replace(/;\s*\./g, '.');
  t = cap(t);
  if (!/[.!?]$/.test(t)) t += '.';
  return t;
}

/** Infinitivo -> imperativo (você). Lista fechada de verbos frequentes nas instruções. */
const INFINITIVE = {
  ligar: 'prenda', prender: 'prenda', guiar: 'conduza', conduzir: 'conduza', rodar: 'gire', girar: 'gire',
  reclinar: 'recline-se', subir: 'suba', descer: 'desça', plantar: 'apoie', apoiar: 'apoie', posicionar: 'posicione',
  puxar: 'puxe', empurrar: 'empurre', estender: 'estenda', manter: 'mantenha', segurar: 'segure',
  levantar: 'levante', abaixar: 'abaixe', baixar: 'abaixe', inclinar: 'incline', colocar: 'coloque',
  sentar: 'sente-se', deitar: 'deite-se', ajoelhar: 'ajoelhe-se', flexionar: 'flexione', contrair: 'contraia',
  pressionar: 'pressione', retornar: 'retorne', voltar: 'volte', repetir: 'repita', trazer: 'traga',
  levar: 'leve', ajustar: 'ajuste', pegar: 'pegue', agarrar: 'segure', mover: 'mova', elevar: 'eleve',
  carregar: 'prepare', expirar: 'expire', inspirar: 'inspire', respirar: 'respire', pausar: 'pause', parar: 'pare',
};
const INF_ALT = Object.keys(INFINITIVE).join('|');

/** Converte só quando a frase começa no infinitivo; coordenações seguintes acompanham. */
function infinitiveToImperative(text) {
  const m = text.match(new RegExp(`^(${INF_ALT})(?![\\p{L}-])`, 'iu'));
  if (!m) return text;
  let out = cap(INFINITIVE[m[1].toLowerCase()]) + text.slice(m[1].length);
  out = out.replace(new RegExp(`((?:\\be|,|;) )(${INF_ALT})(?![\\p{L}-])`, 'gu'), (_, sep, verb) => `${sep}${INFINITIVE[verb]}`);
  return out;
}

function fixInstructionOnce(text) {
  let t = text;
  t = infinitiveToImperative(t);
  t = singularImperative(t);
  t = replacePossessives(t);
  t = applyList(t, INSTRUCTION_FIXES);
  t = bendToFlex(t);
  return tidyPunctuation(t);
}

/**
 * Revisa uma instrução traduzida automaticamente. As regras são reaplicadas até o texto
 * estabilizar (ponto fixo), o que garante idempotência mesmo quando uma regra habilita outra.
 */
export function fixInstruction(text) {
  let current = text;
  for (let i = 0; i < 5; i++) {
    const next = fixInstructionOnce(current);
    if (next === current) return next;
    current = next;
  }
  return current;
}

// ---------------------------------------------------------------------------------------
// Nomes (quando o construtor de nomes não reconhece todos os termos)

/** Palavras que mantêm maiúscula em nomes. */
const PROPER = new Set([
  'Smith', 'Scott', 'EZ', 'V', 'T', 'Y', 'W', 'L', 'Arnold', 'Zottman', 'Pallof', 'Pendlay', 'Jefferson', 'Svend',
  'Gironda', 'JM', 'Tate', 'Bradford', 'Hindu', 'Cossack', 'Turkish', 'TRX', 'Hammer', 'Rocky', 'London', 'Thibaudeau',
  'Janda', 'Otis', 'Frankenstein', 'Kayak', 'Russian', 'Bulgarian', 'Bosu', 'Hyght',
]);

function sentenceCase(name) {
  const words = name.split(' ');
  const capitalized = words.filter((w) => /^\p{Lu}\p{Ll}/u.test(w)).length;
  if (words.length < 3 || capitalized < Math.ceil(words.length * 0.6)) return name; // não está em Title Case
  return words
    .map((w, i) => {
      const bare = w.replace(/[^\p{L}]/gu, '');
      if (i === 0 || PROPER.has(bare) || /^\p{Lu}{2,}$/u.test(bare)) return w;
      return w.toLowerCase();
    })
    .join(' ');
}

// Limites de palavra com suporte a acentos (o \b do JavaScript só reconhece ASCII).
const W = (s) => new RegExp(`(?<![\\p{L}])${s}(?![\\p{L}])`, 'giu');
const NAME_FIXES = [
  [W('haltere único'), 'halter'],
  [W('(h)altere'), '$1alter'],
  [W('bolas? de (?:exercícios?|estabilidade)'), 'bola suíça'],
  [W('bola medicinal'), 'medicine ball'],
  [W('no aparelho'), 'na máquina'],
  [W('em aparelho'), 'na máquina'],
  [W('em máquina'), 'na máquina'],
  [W('do aparelho'), 'da máquina'],
  // não aplica quando o braço é qualificado ("com um braço levantado" descreve a posição)
  [W('(?:com|em) (?:um )?(?:braço só|único braço|um braço só|um braço)(?! (?:levantad|estendid|apoiad|elevad|dobrad|flexionad))'), 'unilateral'],
  [W('(p)ulldown'), '$1uxada'],
  [W('(?:de|com) (?:um )?braço único'), 'unilateral'],
  [W('de um braço'), 'unilateral'],
  [W('com (?:uma )?(?:perna só|única perna|uma perna só|uma perna)'), 'unilateral'],
  [W('de uma perna'), 'unilateral'],
  [W('(?:no|com|de) cabos?'), 'na polia'],
  [W('banco scott'), 'banco Scott'],
  [W('(?:na|no|em) máquina a cabo'), 'na polia'],
  [W('(?:na|no) máquina smith'), 'no Smith'],
  [W('máquina smith'), 'Smith'],
];

/** Revisa um nome traduzido automaticamente. `original` é o nome em inglês. */
export function fixName(name, original = '') {
  let n = sentenceCase(name.replace(/\s+/g, ' ').trim());
  n = applyList(n, NAME_FIXES);
  const o = original.toLowerCase();
  if (/\bwrist curl/.test(o)) n = n.replace(/^Flexão (reversa |inversa )?de punho/i, (m, adj) => `Rosca de punho${adj ? ` ${adj.trim()}` : ''}`);
  // O tradutor às vezes inverte inclinado/declinado; o nome original é a referência.
  if (/\bdecline\b/.test(o) && !/\bincline\b/.test(o)) n = n.replace(W('inclinad(o|a)'), 'declinad$1');
  if (/\bincline\b/.test(o) && !/\bdecline\b/.test(o)) n = n.replace(W('declinad(o|a)'), 'inclinad$1');
  return cap(n);
}
