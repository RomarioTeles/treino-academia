package br.com.academia.exercisecatalog.domain;

import java.util.Map;

/**
 * Item lido de um arquivo de origem.
 *
 * @param fileName nome do arquivo (ex.: {@code 0br45wL.json})
 * @param raw conteúdo JSON como mapa, preservando todos os campos e a ordem; {@code null} se ilegível
 * @param exercise modelo tipado; {@code null} se a estrutura não pôde ser convertida
 * @param readError motivo quando o arquivo não pôde ser lido ou não é um objeto JSON válido
 * @param conversionError motivo quando o JSON é válido, mas não corresponde ao modelo tipado
 */
public record ExerciseSource(
        String fileName,
        Map<String, Object> raw,
        Exercise exercise,
        String readError,
        String conversionError) {

    public static ExerciseSource unreadable(String fileName, String reason) {
        return new ExerciseSource(fileName, null, null, reason, null);
    }

    public boolean isReadable() {
        return readError == null && raw != null;
    }

    /** Identificador informado no arquivo, se houver (para o relatório). */
    public String declaredId() {
        if (raw != null && raw.get("id") instanceof String id && !id.isBlank()) {
            return id;
        }
        return null;
    }

    /** Nome do arquivo sem a extensão {@code .json}. */
    public String baseName() {
        int dot = fileName.lastIndexOf('.');
        return dot > 0 ? fileName.substring(0, dot) : fileName;
    }
}
