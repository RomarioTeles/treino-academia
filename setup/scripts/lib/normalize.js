/**
 * Normaliza um valor categórico para um identificador compatível com enum Java.
 *
 * Regras: maiúsculas, sem acentos/diacríticos, espaços e hífens viram "_",
 * caracteres especiais removidos, "_" duplicados colapsados, sem "_" nas pontas.
 *
 * Ex.: "Deltoide anterior" -> "DELTOIDE_ANTERIOR"; "Máquina Smith" -> "MAQUINA_SMITH"
 */
export function normalizeEnumValue(value) {
  if (typeof value !== 'string') return '';
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '') // remove diacríticos
    .toUpperCase()
    .replace(/[\s\-\u2010-\u2015]+/g, '_') // espaços e hífens -> _
    .replace(/[^A-Z0-9_]/g, '') // remove caracteres especiais
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
}
