#!/usr/bin/env bash
#
# Executa a importação do catálogo de exercícios para o Cloud Firestore.
#
# Este script apenas verifica pré-requisitos e dispara o Job. Toda a lógica de importação está
# no Java (Spring Batch).
#
# Uso:
#   scripts/import-exercises.sh [FULL|INCREMENTAL] [argumentos extras do Spring Boot...]
#
# Variáveis de ambiente:
#   FIREBASE_PROJECT_ID             ID do projeto Firebase (obrigatório, exceto se a Service Account o informar)
#   GOOGLE_APPLICATION_CREDENTIALS  caminho do JSON da Service Account (fora do repositório)
#   FIRESTORE_EMULATOR_HOST         usa o Firebase Emulator (ex.: 127.0.0.1:8080) em vez do Firestore real
#   EXERCISES_SOURCE_DIR            pasta dos JSONs pt-BR (padrão: ./data/exercises/pt-BR)
#   TAXONOMY_SOURCE_DIR             pasta com bodyParts.json, equipment.json e muscles.json
#                                   (padrão: <EXERCISES_SOURCE_DIR>/../taxonomy; gere com "npm run taxonomy")
#   IMPORTER_JAR                    caminho do JAR (padrão: target/exercise-catalog-importer.jar)
#
# Códigos de saída: 0 = sucesso; 2 = concluído com falhas de itens; 1 = falha do Job;
#                   3 = pré-requisito ausente.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
cd "${PROJECT_DIR}"

MODE="${1:-FULL}"
if [[ $# -gt 0 ]]; then shift; fi
MODE="$(echo "${MODE}" | tr '[:lower:]' '[:upper:]')"

SOURCE_DIR="${EXERCISES_SOURCE_DIR:-./data/exercises/pt-BR}"
TAXONOMY_DIR="${TAXONOMY_SOURCE_DIR:-${SOURCE_DIR}/../taxonomy}"
JAR="${IMPORTER_JAR:-target/exercise-catalog-importer.jar}"
ADC_FILE="${CLOUDSDK_CONFIG:-${HOME}/.config/gcloud}/application_default_credentials.json"

fail() {
  echo "ERRO: $1" >&2
  exit 3
}

# 1. Modo
if [[ "${MODE}" != "FULL" && "${MODE}" != "INCREMENTAL" ]]; then
  fail "modo inválido '${MODE}'. Use FULL ou INCREMENTAL."
fi

# 2. Java 21+
command -v java >/dev/null 2>&1 || fail "Java não encontrado no PATH (é necessário Java 21 ou superior)."
JAVA_VERSION_LINE="$(java -version 2>&1 | head -n 1)"
JAVA_MAJOR="$(echo "${JAVA_VERSION_LINE}" | sed -E 's/.*version "([0-9]+).*/\1/')"
if [[ ! "${JAVA_MAJOR}" =~ ^[0-9]+$ ]] || (( JAVA_MAJOR < 21 )); then
  fail "Java 21 ou superior é necessário (encontrado: ${JAVA_VERSION_LINE})."
fi

# 3. Credenciais
if [[ -n "${FIRESTORE_EMULATOR_HOST:-}" ]]; then
  echo "Usando o Firebase Emulator em ${FIRESTORE_EMULATOR_HOST} (nenhuma credencial real será usada)."
elif [[ -n "${GOOGLE_APPLICATION_CREDENTIALS:-}" ]]; then
  [[ -r "${GOOGLE_APPLICATION_CREDENTIALS}" ]] \
    || fail "GOOGLE_APPLICATION_CREDENTIALS aponta para um arquivo inexistente ou ilegível: ${GOOGLE_APPLICATION_CREDENTIALS}"
  case "$(cd "$(dirname "${GOOGLE_APPLICATION_CREDENTIALS}")" && pwd)/" in
    "${PROJECT_DIR}/"*) echo "AVISO: a credencial está dentro do projeto. Mantenha-a fora do repositório." >&2 ;;
  esac
elif [[ -r "${ADC_FILE}" ]]; then
  echo "Usando Application Default Credentials (${ADC_FILE})."
elif [[ -n "${GOOGLE_CLOUD_PROJECT:-}${K_SERVICE:-}" ]]; then
  echo "Ambiente Google Cloud detectado: usando as credenciais do metadata server."
else
  fail "credenciais do Firebase não configuradas. Defina GOOGLE_APPLICATION_CREDENTIALS, execute 'gcloud auth application-default login' ou use FIRESTORE_EMULATOR_HOST."
fi

if [[ -z "${FIREBASE_PROJECT_ID:-}" && -z "${FIRESTORE_EMULATOR_HOST:-}" ]]; then
  echo "AVISO: FIREBASE_PROJECT_ID não definido; será usado o projeto da Service Account, se houver." >&2
fi

# 4. Pasta de exercícios
[[ -d "${SOURCE_DIR}" ]] || fail "pasta de exercícios não encontrada: ${SOURCE_DIR} (defina EXERCISES_SOURCE_DIR)."
JSON_COUNT="$(find "${SOURCE_DIR}" -maxdepth 1 -type f -iname '*.json' | wc -l | tr -d ' ')"
(( JSON_COUNT > 0 )) || fail "nenhum arquivo .json em ${SOURCE_DIR}."

# 4b. Catálogos auxiliares (bodyParts, equipment, muscles)
[[ -d "${TAXONOMY_DIR}" ]] \
  || fail "pasta dos catálogos auxiliares não encontrada: ${TAXONOMY_DIR} (gere com 'npm run taxonomy' no projeto setup ou defina TAXONOMY_SOURCE_DIR)."

# 5. JAR
[[ -f "${JAR}" ]] || fail "JAR não encontrado: ${JAR}. Gere com 'mvn package' (ou defina IMPORTER_JAR)."

echo "Importando ${JSON_COUNT} arquivo(s) de ${SOURCE_DIR} e os catálogos de ${TAXONOMY_DIR} (modo ${MODE})..."

# 6. Executa o Job e propaga o código de saída do Java
set +e
java ${JAVA_OPTS:-} -jar "${JAR}" \
  --spring.batch.job.enabled=true \
  --app.exercise-import.mode="${MODE}" \
  --app.exercise-import.source-directory="${SOURCE_DIR}" \
  --app.taxonomy-import.source-directory="${TAXONOMY_DIR}" \
  "$@"
STATUS=$?
set -e

case "${STATUS}" in
  0) echo "Importação concluída sem falhas." ;;
  2) echo "Importação concluída COM FALHAS de itens. Consulte o relatório em data/exercises/reports/firestore-import/." >&2 ;;
  *) echo "Importação FALHOU (código ${STATUS}). Consulte o log e o relatório." >&2 ;;
esac
exit "${STATUS}"
