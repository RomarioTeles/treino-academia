/**
 * Verificações de consistência entre o exercício (nome original), músculos, partes do corpo e
 * equipamentos. Nada é alterado automaticamente: cada achado vira um registro para revisão manual.
 *
 * As regras são heurísticas conservadoras baseadas em termos explícitos do nome original.
 */

/** Movimento (regex no nome original) -> músculos principais esperados (basta um coincidir). */
const MOVEMENT_MUSCLES = [
  { re: /\bwrist (?:curl|roller|extension|flexion)/, label: 'rosca/flexão de punho', expect: ['ANTEBRACOS', 'FLEXORES_DO_PUNHO', 'EXTENSORES_DO_PUNHO'] },
  { re: /\bleg curl/, label: 'flexão de pernas', expect: ['POSTERIOR_DE_COXA'] },
  { re: /\b(?:biceps|hammer|preacher|concentration|spider|drag|zottman|reverse) curl|\bcurl\b(?!.*\b(?:wrist|leg|up)\b)/, label: 'rosca', expect: ['BICEPS', 'BRAQUIAL', 'ANTEBRACOS'], skipIf: /\bwrist curl|\bleg curl|\bhamstring curl|\bback curl|\bab\b|crunch|sit.?up/ },
  { re: /\bcalf\b|\bcalves\b/, label: 'panturrilha', expect: ['PANTURRILHAS', 'SOLEO'] },
  { re: /\bshrug/, label: 'encolhimento', expect: ['TRAPEZIO'] },
  { re: /\b(?:lateral|front) raise/, label: 'elevação lateral/frontal', expect: ['DELTOIDE'] },
  { re: /\brear delt|\breverse fly|\brear lateral|\brear fly/, label: 'deltoide posterior', expect: ['DELTOIDE', 'DELTOIDE_POSTERIOR', 'PARTE_SUPERIOR_DAS_COSTAS', 'ROMBOIDES', 'TRAPEZIO'] },
  { re: /\bbench press|\bpush.?up|\bchest press|\bchest fly|\bcrossover|\bpec deck/, label: 'empurrar (peito)', expect: ['PEITORAL', 'TRICEPS', 'DELTOIDE', 'SERRATIL_ANTERIOR'] },
  { re: /\btriceps|\bpushdown|\bkickback|\bskull.?crusher/, label: 'tríceps', expect: ['TRICEPS'], skipIf: /glute|donkey|stretch|straight arm/ },
  { re: /\bpulldown|\bpull.?up|\bchin.?up|\brow\b/, label: 'puxar (costas)', expect: ['LATISSIMO_DO_DORSO', 'PARTE_SUPERIOR_DAS_COSTAS', 'BICEPS', 'TRAPEZIO', 'ROMBOIDES', 'DELTOIDE'], skipIf: /\bdip\b/ },
  { re: /\bsquat|\blunge|\bleg press|\bstep.?up/, label: 'agachar/afundo', expect: ['QUADRICEPS', 'GLUTEOS', 'ADUTORES', 'POSTERIOR_DE_COXA'], skipIf: /stretch/ },
  { re: /\bdeadlift|\bgood morning|\bhip thrust|\bglute bridge/, label: 'extensão de quadril', expect: ['GLUTEOS', 'POSTERIOR_DE_COXA', 'ERETORES_DA_ESPINHA', 'QUADRICEPS'] },
  { re: /\bcrunch|\bsit.?up|\bleg raise\b|\bknee raise\b|\bplank|\bv.?up\b|\brussian twist/, label: 'abdominal', expect: ['ABDOMINAIS', 'OBLIQUOS', 'FLEXORES_DO_QUADRIL'] },
  { re: /\bmilitary press|\bshoulder press|\boverhead press|\barnold press/, label: 'desenvolvimento', expect: ['DELTOIDE', 'TRICEPS'] },
  { re: /\bleg extension/, label: 'cadeira extensora', expect: ['QUADRICEPS'] },
  { re: /\bhip abduction|\babductor/, label: 'abdução', expect: ['ABDUTORES', 'GLUTEOS'] },
  { re: /\bhip adduction|\badductor/, label: 'adução', expect: ['ADUTORES'] },
];

/** Músculo principal -> partes do corpo compatíveis. */
const MUSCLE_BODY_PARTS = {
  PEITORAL: ['PEITO'], TRICEPS: ['BRACOS'], BICEPS: ['BRACOS'], BRAQUIAL: ['BRACOS'], DELTOIDE: ['OMBROS'],
  DELTOIDE_POSTERIOR: ['OMBROS', 'COSTAS'], LATISSIMO_DO_DORSO: ['COSTAS'], PARTE_SUPERIOR_DAS_COSTAS: ['COSTAS'],
  TRAPEZIO: ['COSTAS', 'OMBROS', 'PESCOCO'], ROMBOIDES: ['COSTAS'], ERETORES_DA_ESPINHA: ['COSTAS', 'ABDOMEN'],
  ABDOMINAIS: ['ABDOMEN'], OBLIQUOS: ['ABDOMEN'], SERRATIL_ANTERIOR: ['PEITO', 'ABDOMEN', 'COSTAS', 'OMBROS'],
  ANTEBRACOS: ['ANTEBRACOS'], PANTURRILHAS: ['PARTE_INFERIOR_DAS_PERNAS'], SOLEO: ['PARTE_INFERIOR_DAS_PERNAS'],
  TIBIAL_ANTERIOR: ['PARTE_INFERIOR_DAS_PERNAS'], QUADRICEPS: ['COXAS'], POSTERIOR_DE_COXA: ['COXAS'],
  GLUTEOS: ['COXAS', 'COSTAS'], ADUTORES: ['COXAS'], ABDUTORES: ['COXAS'], FLEXORES_DO_QUADRIL: ['COXAS', 'ABDOMEN'],
  ELEVADOR_DA_ESCAPULA: ['PESCOCO', 'COSTAS', 'OMBROS'], ESTERNOCLEIDOMASTOIDEO: ['PESCOCO'],
  SISTEMA_CARDIOVASCULAR: ['CARDIO'],
};

/** Equipamento citado explicitamente no nome original -> identificadores aceitos. */
const NAME_EQUIPMENT = [
  { re: /\bdumbbells?\b/, expect: ['HALTER'] },
  { re: /\bbarbell\b(?!.*\b(?:ez|olympic|trap)\b)/, expect: ['BARRA', 'BARRA_OLIMPICA', 'BARRA_EZ'], skipIf: /\bez\b/ },
  { re: /\bez[- ]?(?:bar|barbell|curl)/, expect: ['BARRA_EZ', 'BARRA'] },
  { re: /\bcable\b/, expect: ['POLIA'] },
  { re: /\bsmith\b/, expect: ['MAQUINA_SMITH'] },
  { re: /\bkettlebells?\b/, expect: ['KETTLEBELL'] },
  { re: /\b(?:resistance )?bands?\b/, expect: ['FAIXA_ELASTICA'] },
  { re: /\btrap bar\b/, expect: ['BARRA_HEXAGONAL'] },
  { re: /\b(?:stability|exercise|swiss) ball\b/, expect: ['BOLA_SUICA'] },
  { re: /\bmedicine ball\b/, expect: ['MEDICINE_BALL'] },
  { re: /\bbosu\b/, expect: ['BOSU'] },
  { re: /\bsled\b/, expect: ['MAQUINA_DE_TRENO'] },
  { re: /\bsuspension\b|\btrx\b/, expect: ['FITAS_DE_SUSPENSAO'] },
  { re: /\btowel\b/, expect: ['TOALHA'] },
];

/**
 * @returns {{ biomechanical: object[], structural: object[] }}
 */
export function checkConsistency(exercise, originalName) {
  const name = (originalName || '').toLowerCase().replace(/-/g, ' ');
  const primary = exercise.muscles?.primary ?? [];
  const secondary = exercise.muscles?.secondary ?? [];
  const bodyParts = exercise.bodyParts ?? [];
  const equipment = exercise.equipment ?? [];
  const biomechanical = [];
  const structural = [];
  const isStretch = /\bstretch\b|\bpose\b|\bmobility\b/.test(name);

  if (!primary.length) structural.push({ issue: 'sem músculo principal' });
  if (!bodyParts.length) structural.push({ issue: 'sem parte do corpo' });
  if (!equipment.length) structural.push({ issue: 'sem equipamento' });
  const dup = primary.filter((m) => secondary.includes(m));
  if (dup.length) structural.push({ issue: 'músculo listado como principal e secundário', values: dup });

  if (!isStretch) {
    const matched = MOVEMENT_MUSCLES.filter((r) => r.re.test(name) && !(r.skipIf && r.skipIf.test(name)));
    if (matched.length) {
      const expected = [...new Set(matched.flatMap((r) => r.expect))];
      if (!primary.some((m) => expected.includes(m))) {
        biomechanical.push({
          issue: 'músculo principal incompatível com o movimento do nome',
          movement: matched.map((r) => r.label),
          primary,
          expectedAnyOf: expected,
        });
      }
    }
  }

  for (const m of primary) {
    const allowed = MUSCLE_BODY_PARTS[m];
    if (allowed && !bodyParts.some((b) => allowed.includes(b))) {
      biomechanical.push({ issue: 'músculo principal sem parte do corpo correspondente', muscle: m, bodyParts, expectedAnyOf: allowed });
    }
  }

  for (const rule of NAME_EQUIPMENT) {
    if (rule.re.test(name) && !(rule.skipIf && rule.skipIf.test(name)) && !equipment.some((e) => rule.expect.includes(e))) {
      structural.push({ issue: 'equipamento citado no nome ausente da lista', expectedAnyOf: rule.expect, equipment });
    }
  }

  return { biomechanical, structural };
}
