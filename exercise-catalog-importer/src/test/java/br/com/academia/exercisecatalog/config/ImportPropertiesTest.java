package br.com.academia.exercisecatalog.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import br.com.academia.exercisecatalog.domain.ImportMode;
import java.nio.file.Path;
import java.time.Duration;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class ImportPropertiesTest {

    private static ImportProperties props(int chunkSize, int maxRetries, String collection) {
        return new ImportProperties(Path.of("src"), Path.of("reports"), collection, chunkSize, ImportMode.FULL,
                maxRetries, Duration.ofMillis(500));
    }

    @Test
    void acceptsValidValuesIncludingLimits() {
        assertThat(props(1, 0, "exercises").chunkSize()).isEqualTo(1);
        assertThat(props(ImportProperties.MAX_CHUNK_SIZE, ImportProperties.MAX_RETRIES_LIMIT, "exercises").chunkSize())
                .isEqualTo(500);
    }

    @ParameterizedTest
    @ValueSource(ints = {0, -1, 501, 1000})
    void rejectsChunkSizeOutsideFirestoreSafeRange(int chunkSize) {
        assertThatThrownBy(() -> props(chunkSize, 3, "exercises"))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("chunk-size deve estar entre 1 e 500");
    }

    @ParameterizedTest
    @ValueSource(ints = {-1, 11})
    void rejectsInvalidRetries(int retries) {
        assertThatThrownBy(() -> props(100, retries, "exercises")).hasMessageContaining("max-retries");
    }

    @ParameterizedTest
    @ValueSource(strings = {"", " ", "a/b"})
    void rejectsInvalidCollection(String collection) {
        assertThatThrownBy(() -> props(100, 3, collection)).hasMessageContaining("collection");
    }

    @Test
    void rejectsMissingModeAndNegativeBackoff() {
        assertThatThrownBy(() -> new ImportProperties(Path.of("s"), Path.of("r"), "exercises", 100, null, 3,
                Duration.ZERO)).hasMessageContaining("mode");
        assertThatThrownBy(() -> new ImportProperties(Path.of("s"), Path.of("r"), "exercises", 100, ImportMode.FULL,
                3, Duration.ofMillis(-1))).hasMessageContaining("retry-backoff");
    }
}
