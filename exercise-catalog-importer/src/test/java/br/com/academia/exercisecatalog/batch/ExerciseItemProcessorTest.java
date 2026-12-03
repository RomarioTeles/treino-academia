package br.com.academia.exercisecatalog.batch;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.academia.exercisecatalog.TestExercises;
import br.com.academia.exercisecatalog.config.JsonMappers;
import br.com.academia.exercisecatalog.domain.ContentHasher;
import br.com.academia.exercisecatalog.domain.ExerciseDocument;
import br.com.academia.exercisecatalog.domain.ExerciseSource;
import br.com.academia.exercisecatalog.domain.ExerciseValidator;
import br.com.academia.exercisecatalog.domain.ImportMode;
import br.com.academia.exercisecatalog.report.ImportError;
import br.com.academia.exercisecatalog.report.ImportError.Stage;
import br.com.academia.exercisecatalog.report.ImportStatistics;
import java.nio.file.Path;
import java.time.OffsetDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.batch.infrastructure.item.ExecutionContext;

class ExerciseItemProcessorTest {

    @TempDir
    Path dir;

    private final ImportStatistics statistics = new ImportStatistics();
    private final ExerciseItemProcessor processor =
            new ExerciseItemProcessor(new ExerciseValidator(), new ContentHasher(), statistics);

    @BeforeEach
    void setUp() {
        statistics.start(ImportMode.FULL, OffsetDateTime.now());
    }

    private ExerciseSource read(String fileName, Map<String, Object> content) {
        TestExercises.write(dir, fileName, content);
        ExerciseItemReader reader = new ExerciseItemReader(dir, JsonMappers.reader(), statistics);
        reader.open(new ExecutionContext());
        ExerciseSource source;
        while ((source = reader.read()) != null) {
            if (source.fileName().equals(fileName)) {
                return source;
            }
        }
        throw new AssertionError("arquivo não lido: " + fileName);
    }

    @Test
    void validExerciseBecomesDocumentPreservingDataAndAddingActive() {
        Map<String, Object> original = TestExercises.valid("0br45wL");

        ExerciseDocument document = processor.process(read("0br45wL.json", original));

        Map<String, Object> expected = new LinkedHashMap<>(original);
        expected.put("active", true);
        assertThat(document.id()).isEqualTo("0br45wL");
        assertThat(document.fileName()).isEqualTo("0br45wL.json");
        assertThat(document.data()).isEqualTo(expected);
        assertThat(document.contentHash()).isEqualTo(new ContentHasher().hash(expected));
        assertThat(statistics.errors()).isEmpty();
    }

    @Test
    void categoricalValuesAreNotModified() {
        Map<String, Object> original = TestExercises.valid("a");
        original.put("equipment", List.of("MAQUINA_SMITH", "BARRA_EZ"));

        ExerciseDocument document = processor.process(read("a.json", original));

        assertThat(document.data().get("equipment")).isEqualTo(List.of("MAQUINA_SMITH", "BARRA_EZ"));
        assertThat(document.data().get("muscles")).isEqualTo(original.get("muscles"));
    }

    @Test
    void activeFromFileIsPreserved() {
        Map<String, Object> original = TestExercises.valid("a");
        original.put("active", false);

        assertThat(processor.process(read("a.json", original)).data()).containsEntry("active", false);
    }

    @Test
    void idDifferentFromFileNameIsRejectedAndRecorded() {
        Map<String, Object> original = TestExercises.valid("OUTRO");

        assertThat(processor.process(read("a.json", original))).isNull();
        assertThat(statistics.errors()).singleElement().satisfies(error -> {
            assertThat(error.file()).isEqualTo("a.json");
            assertThat(error.exerciseId()).isEqualTo("OUTRO");
            assertThat(error.stage()).isEqualTo(Stage.VALIDATION);
            assertThat(error.reason()).contains("não corresponde ao nome do arquivo");
        });
        assertThat(statistics.failed()).isEqualTo(1);
    }

    @Test
    void unreadableFileIsRejectedAndRecorded() {
        TestExercises.writeRaw(dir, "quebrado.json", "{ não é json");
        ExerciseItemReader reader = new ExerciseItemReader(dir, JsonMappers.reader(), statistics);
        reader.open(new ExecutionContext());

        assertThat(processor.process(reader.read())).isNull();
        assertThat(statistics.errors()).extracting(ImportError::file).containsExactly("quebrado.json");
    }

    @Test
    void conversionErrorIsRejectedEvenWhenRawValidationPasses() {
        ExerciseSource source = new ExerciseSource("a.json", TestExercises.valid("a"), null, null, "Estrutura incompatível");

        assertThat(processor.process(source)).isNull();
        assertThat(statistics.errors()).singleElement()
                .satisfies(error -> assertThat(error.reason()).isEqualTo("Estrutura incompatível"));
    }

    @Test
    void oversizedDocumentIsRejected() {
        Map<String, Object> original = TestExercises.valid("a");
        original.put("instructions", List.of("x".repeat(ExerciseItemProcessor.MAX_DOCUMENT_BYTES + 1)));

        assertThat(processor.process(read("a.json", original))).isNull();
        assertThat(statistics.errors()).singleElement()
                .satisfies(error -> assertThat(error.reason()).contains("excede o limite de tamanho"));
    }
}
