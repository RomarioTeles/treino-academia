/**
 * Pré e pós-processamento para tradutores neurais genéricos (LibreTranslate/Argos),
 * que traduzem termos de academia de forma literal ("barbell" -> "campainha",
 * "kettlebell" -> "chaleira", "smith" -> "ferreiro", "lunge" -> "buraco", "core" -> "núcleo").
 *
 * Estratégia, validada contra a instância local:
 *  1. Reescrever o inglês para termos que o modelo traduz corretamente
 *     (ex.: "barbell" -> "bar", "cable" -> "pulley", "brace" -> "contract").
 *  2. Termos sem boa tradução viram marcadores do tipo nome próprio ("Zlunge"), que o modelo
 *     preserva. Depois da tradução cada marcador vira o termo em pt-BR, com o artigo
 *     ajustado ao gênero.
 *
 * O cache guarda a saída já restaurada, então mudanças aqui exigem apagar as entradas
 * do provedor libretranslate em data/.cache/translations.json para retraduzir.
 */

/** Reescritas no texto em inglês (ordem importa: frases mais específicas primeiro). */
const SOURCE_REWRITES = [
  [/\b(?:preacher curl|preacher) bench(es)?\b/gi, 'Zscottbench'],
  [/\b(?:preacher curl|preacher) pad\b/gi, 'Zscottpad'],
  [/\bpreacher\b/gi, 'Scott'],
  [/\b(?:your |the )?core (?:engaged|tight|braced|activated|active|firm)\b/gi, 'your abdominal muscles contracted'],
  // Pegadas
  [/\boverhand grip\b/gi, 'Zpronatedgrip'],
  [/\bpronated grip\b/gi, 'Zpronatedgrip'],
  [/\bunderhand grip\b/gi, 'Zsupinatedgrip'],
  [/\bsupinated grip\b/gi, 'Zsupinatedgrip'],
  [/\bneutral grip\b/gi, 'Zneutralgrip'],
  [/\breverse grip\b/gi, 'Zreversegrip'],
  [/\bclose grip\b/gi, 'Zclosegrip'],
  [/\b(?:narrow) grip\b/gi, 'Zclosegrip'],
  [/\bwide grip\b/gi, 'Zwidegrip'],
  // Equipamentos
  [/\bez[- ]?(?:curl )?bar(?:bell)?s?\b/gi, 'Zezbar'],
  [/\bsmith machine\b/gi, 'Smith machine'],
  [/\bsmith\b/gi, 'Smith machine'],
  [/\bpull-?up bar\b/gi, 'fixed bar'],
  [/\bbarbells\b/gi, 'bars'],
  [/\bbarbell\b/gi, 'bar'],
  [/\bkettlebells\b/gi, 'Zkettlebells'],
  [/\bkettlebell\b/gi, 'Zkettlebell'],
  [/\b(?:stability|exercise|swiss) ball\b/gi, 'Zswissball'],
  [/\b(?:resistance )?bands\b/gi, 'elastic bands'],
  [/\b(?:resistance )?band\b/gi, 'elastic band'],
  [/\bcable handles\b/gi, 'Zhandles'],
  [/\bcable handle\b/gi, 'Zhandle'],
  [/\bcable machine\b/gi, 'pulley machine'],
  [/\bcables\b/gi, 'pulleys'],
  [/\bcable\b/gi, 'pulley'],
  [/\bhandles\b/gi, 'Zhandles'],
  [/\bhandle\b/gi, 'Zhandle'],
  [/\bpads\b/gi, 'Zpads'],
  [/\bpad\b/gi, 'Zpad'],
  // Movimentos e verbos
  [/\blunges\b/gi, 'Zlunges'],
  [/\blunge\b/gi, 'Zlunge'],
  [/\bthe curl\b/gi, 'the movement'],
  [/\bcurling\b/gi, 'lifting'],
  [/\bcurls\b/gi, 'lifts'],
  [/\bcurl\b/gi, 'lift'],
  [/\bhinge (?:forward )?at the hips\b/gi, 'bend forward at the hips'],
  [/\bhinging\b/gi, 'bending forward'],
  [/\bhinge\b/gi, 'bend forward'],
  [/\bbracing\b/gi, 'contracting'],
  [/\bbraced\b/gi, 'contracted'],
  [/\bbrace\b/gi, 'contract'],
  [/\b(?:your|the) core\b/gi, 'your abdominal muscles'],
  [/\bcore\b/gi, 'abdominal muscles'],
  [/\bset yourself\b/gi, 'position yourself'],
  [/\bset up\b/gi, 'get into position'],
  [/\bset (the|your|both|one|a|each)\b/gi, 'position $1'],
  [/\bquiet\b/gi, 'still'],
  [/\btrunk\b/gi, 'torso'],
  [/\breps\b/gi, 'repetitions'],
  [/\brep\b/gi, 'repetition'],
  [/\bthe set\b/gi, 'the series'],
  [/\breset\b/gi, 'readjust'],
  [/\bstand tall\b/gi, 'stand upright'],
  [/\bsettle onto your back\b/gi, 'lie on your back'],
  [/\bsettle onto (a|the) (flat |decline |incline )?bench\b/gi, 'lie on $1 $2bench'],
  [/\bsettle onto\b/gi, 'position yourself on'],
  [/\bplanks?\b/gi, 'Zplank'],
  [/\b(?:the )?balls of (?:your|the|each) feet\b/gi, 'Zballsfeet'],
  [/\b(?:the )?ball of (?:your|the) foot\b/gi, 'Zballsfeet'],
  [/\bheels\b/gi, 'Zheels'],
  [/\bheel\b/gi, 'Zheel'],
  [/\bfootrests?\b/gi, 'foot supports'],
  [/\babout (shoulder|hip)[- ]width\b/gi, '$1 width'],
];

/**
 * Reescritas aplicadas só a nomes de exercício (texto curto, sem ponto final),
 * onde o termo é o nome do movimento e não um verbo da instrução.
 */
const NAME_REWRITES = [
  [/\bbench press\b/gi, 'Zbenchpress'],
  [/\bdeadlifts?\b/gi, 'Zdeadlift'],
  [/\bpull-?downs?\b/gi, 'Zpulldown'],
  [/\bpush-?downs?\b/gi, 'Zpushdown'],
  [/\bpull-?ups?\b/gi, 'Zpullup'],
  [/\bchin-?ups?\b/gi, 'Zchinup'],
  [/\bpush-?ups?\b/gi, 'Zpushup'],
  [/\bcrunch(?:es)?\b/gi, 'Zcrunch'],
  [/\bcurls?\b/gi, 'Zcurl'],
  [/\brows?\b/gi, 'Zrow'],
  [/\bfly(?:es|s)?\b/gi, 'Zfly'],
  [/\bdips?\b/gi, 'Zdip'],
  [/\bshrugs?\b/gi, 'Zshrug'],
];

/** Nome de exercício: curto e sem pontuação de frase. */
export const looksLikeName = (text) => !/[.!?;]/.test(text) && text.trim().split(/\s+/).length <= 10;

/** Marcadores -> termo pt-BR. g = gênero (m/f); plural indicado pela própria chave. */
const PLACEHOLDERS = {
  zbenchpress: { pt: 'supino', g: 'm' },
  zdeadlift: { pt: 'levantamento terra', g: 'm' },
  zpulldown: { pt: 'puxada', g: 'f' },
  zpushdown: { pt: 'tríceps na polia', g: 'm' },
  zpullup: { pt: 'barra fixa', g: 'f' },
  zchinup: { pt: 'barra fixa supinada', g: 'f' },
  zpushup: { pt: 'flexão de braço', g: 'f' },
  zcrunch: { pt: 'abdominal', g: 'm' },
  zcurl: { pt: 'rosca', g: 'f' },
  zrow: { pt: 'remada', g: 'f' },
  zfly: { pt: 'crucifixo', g: 'm' },
  zdip: { pt: 'mergulho', g: 'm' },
  zshrug: { pt: 'encolhimento de ombros', g: 'm' },
  zpronatedgrip: { pt: 'pegada pronada', g: 'f' },
  zsupinatedgrip: { pt: 'pegada supinada', g: 'f' },
  zneutralgrip: { pt: 'pegada neutra', g: 'f' },
  zreversegrip: { pt: 'pegada invertida', g: 'f' },
  zclosegrip: { pt: 'pegada fechada', g: 'f' },
  zwidegrip: { pt: 'pegada aberta', g: 'f' },
  zezbar: { pt: 'barra EZ', g: 'f' },
  zkettlebells: { pt: 'kettlebells', g: 'm' },
  zkettlebell: { pt: 'kettlebell', g: 'm' },
  zswissball: { pt: 'bola suíça', g: 'f' },
  zhandles: { pt: 'puxadores', g: 'm' },
  zhandle: { pt: 'puxador', g: 'm' },
  zpads: { pt: 'apoios', g: 'm' },
  zpad: { pt: 'apoio', g: 'm' },
  zscottbench: { pt: 'banco Scott', g: 'm' },
  zscottpad: { pt: 'apoio do banco Scott', g: 'm' },
  zplank: { pt: 'prancha', g: 'f' },
  zballsfeet: { pt: 'ponta dos pés', g: 'f' },
  zheels: { pt: 'calcanhares', g: 'm' },
  zheel: { pt: 'calcanhar', g: 'm' },
  zlunges: { pt: 'afundos', g: 'm' },
  zlunge: { pt: 'afundo', g: 'm' },
};

/** Artigo/contração masculino -> feminino (preserva maiúscula inicial). */
const TO_FEMININE = {
  o: 'a', os: 'as', um: 'uma', uns: 'umas', no: 'na', nos: 'nas', do: 'da', dos: 'das',
  ao: 'à', aos: 'às', pelo: 'pela', pelos: 'pelas', num: 'numa', seu: 'sua', seus: 'suas',
  este: 'esta', esse: 'essa', outro: 'outra', mesmo: 'mesma',
};

const matchCase = (source, target) =>
  source[0] === source[0].toUpperCase() ? target[0].toUpperCase() + target.slice(1) : target;

export function prepareSource(text) {
  const rules = looksLikeName(text) ? [...NAME_REWRITES, ...SOURCE_REWRITES] : SOURCE_REWRITES;
  return rules.reduce((acc, [pattern, replacement]) => acc.replace(pattern, replacement), text);
}

/** Restaura marcadores e ajusta artigos femininos. Marcadores não reconhecidos ficam como estão. */
export function restoreTranslation(text) {
  // O modelo às vezes separa o marcador ("bola Zswiss"); reagrupa antes de restaurar.
  let result = text.replace(/\bbolas?\s+zswiss(?:ball)?\b/giu, 'Zswissball').replace(/\bzswiss\b/giu, 'Zswissball')
    .replace(/\bos\s+pés\s+zballs(?:feet)?\b/giu, 'a Zballsfeet')
    .replace(/\bpés\s+zballs(?:feet)?\b/giu, 'Zballsfeet')
    .replace(/\bzballs\b/giu, 'Zballsfeet');
  // Artigo + marcador feminino: "o Zclosegrip" -> "a pegada fechada"
  result = result.replace(/\b([\p{L}]+)\s+(z[a-z]+)\b/giu, (whole, article, token) => {
    const entry = PLACEHOLDERS[token.toLowerCase()];
    const fem = TO_FEMININE[article.toLowerCase()];
    if (!entry || entry.g !== 'f' || !fem) return whole;
    return `${matchCase(article, fem)} ${token}`;
  });
  result = result.replace(/\bz[a-z]+\b/giu, (token) => PLACEHOLDERS[token.toLowerCase()]?.pt ?? token);
  return result;
}

/** Correções no texto traduzido pelo modelo (pt-BR). */
const OUTPUT_FIXES = [
  [/\bbaile suíço\b/gi, 'bola suíça'],
  [/\bbola de estabilidade\b/gi, 'bola suíça'],
  [/\bmáquina de polias?\b/gi, 'polia'],
  [/\bpolias? de cabo\b/gi, 'polia'],
  [/\bmáquina do ferreiro\b/gi, 'máquina Smith'],
  [/\bPendure em\b/g, 'Pendure-se em'],
  [/\bcampainhas?\b/gi, 'barra'],
  // "bar" (barra) às vezes sai sem tradução
  [/\bo bar\b/g, 'a barra'],
  [/\bO bar\b/g, 'A barra'],
  [/\bao bar\b/gi, 'à barra'],
  [/\bdo bar\b/gi, 'da barra'],
  [/\bno bar\b/gi, 'na barra'],
  [/\bpelo bar\b/gi, 'pela barra'],
  [/\bbicicleta fixa\b/gi, 'bicicleta ergométrica'],
  [/\batravés d[ea] ponta dos pés\b/gi, 'na ponta dos pés'],
  // Formas de Portugal -> Brasil
  [/\bnum\b/g, 'em um'],
  [/\bnuma\b/g, 'em uma'],
  [/\bNum\b/g, 'Em um'],
  [/\bNuma\b/g, 'Em uma'],
  [/\b(?:sobre|cerca de) a largura d[oa]s? ombros?\b/gi, 'na largura dos ombros'],
  [/\bà largura d[oa]s? ombros?\b/gi, 'na largura dos ombros'],
  [/\b(?:sobre|cerca de) a largura d[oa]s? quadris?\b/gi, 'na largura do quadril'],
  [/\blargura do ombro\b/gi, 'largura dos ombros'],
];

export function fixOutput(text) {
  return OUTPUT_FIXES.reduce((acc, [pattern, replacement]) => acc.replace(pattern, replacement), text);
}

/** Retorna true se ainda houver marcador não restaurado (tradução deve ir para revisão). */
export function hasLeftoverPlaceholder(text) {
  return /\bZ[a-z]{3,}\b/.test(text);
}
