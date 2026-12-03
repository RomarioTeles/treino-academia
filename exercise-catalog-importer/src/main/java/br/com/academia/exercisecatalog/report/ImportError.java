package br.com.academia.exercisecatalog.report;

/**
 * Falha registrada no relatório.
 *
 * @param file arquivo de origem ({@code null} para falhas do Job)
 * @param exerciseId identificador declarado no arquivo, quando houver
 * @param stage etapa: {@code VALIDATION}, {@code PERSISTENCE} ou {@code JOB}
 * @param reason motivo legível
 */
public record ImportError(String file, String exerciseId, Stage stage, String reason) {

    public enum Stage {
        /** Arquivo ilegível ou exercício inválido. */
        VALIDATION,
        /** Falha de leitura/gravação no Firestore. */
        PERSISTENCE,
        /** Falha que interrompeu o Job (não conta como item). */
        JOB
    }
}
