package br.com.academia.exercisecatalog.config;

import br.com.academia.exercisecatalog.domain.ImportMode;
import java.nio.file.Path;
import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Configurações da importação ({@code app.exercise-import.*}).
 *
 * <p>Validadas na criação: uma configuração inválida impede a aplicação de iniciar.
 *
 * @param sourceDirectory pasta com os JSONs traduzidos (fonte de verdade)
 * @param reportDirectory pasta onde cada execução grava seu relatório
 * @param collection coleção do Firestore
 * @param chunkSize exercícios por chunk / por {@code WriteBatch} (1 a {@value #MAX_CHUNK_SIZE})
 * @param mode modo padrão (pode ser sobrescrito pelo parâmetro de Job {@code mode})
 * @param maxRetries tentativas adicionais em caso de falha de leitura/gravação no Firestore
 * @param retryBackoff espera antes da primeira nova tentativa (dobra a cada tentativa)
 */
@ConfigurationProperties("app.exercise-import")
public record ImportProperties(
        @DefaultValue("./data/exercises/pt-BR") Path sourceDirectory,
        @DefaultValue("./data/exercises/reports/firestore-import") Path reportDirectory,
        @DefaultValue("exercises") String collection,
        @DefaultValue("100") int chunkSize,
        @DefaultValue("FULL") ImportMode mode,
        @DefaultValue("3") int maxRetries,
        @DefaultValue("500ms") Duration retryBackoff) {

    /** Teto conservador de documentos por lote (ver design.md, decisão D11). */
    public static final int MAX_CHUNK_SIZE = 500;

    public static final int MAX_RETRIES_LIMIT = 10;

    public ImportProperties {
        require(sourceDirectory != null, "app.exercise-import.source-directory é obrigatório");
        require(reportDirectory != null, "app.exercise-import.report-directory é obrigatório");
        require(collection != null && !collection.isBlank() && !collection.contains("/"),
                "app.exercise-import.collection deve ser um nome de coleção válido (sem '/')");
        require(chunkSize >= 1 && chunkSize <= MAX_CHUNK_SIZE,
                "app.exercise-import.chunk-size deve estar entre 1 e " + MAX_CHUNK_SIZE + " (valor: " + chunkSize + ")");
        require(mode != null, "app.exercise-import.mode deve ser FULL ou INCREMENTAL");
        require(maxRetries >= 0 && maxRetries <= MAX_RETRIES_LIMIT,
                "app.exercise-import.max-retries deve estar entre 0 e " + MAX_RETRIES_LIMIT + " (valor: " + maxRetries + ")");
        require(retryBackoff != null && !retryBackoff.isNegative(),
                "app.exercise-import.retry-backoff não pode ser negativo");
    }

    private static void require(boolean condition, String message) {
        if (!condition) {
            throw new IllegalArgumentException(message);
        }
    }
}
