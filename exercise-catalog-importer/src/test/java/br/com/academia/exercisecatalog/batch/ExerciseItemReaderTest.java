package br.com.academia.exercisecatalog.batch;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import br.com.academia.exercisecatalog.TestExercises;
import br.com.academia.exercisecatalog.config.JsonMappers;
import br.com.academia.exercisecatalog.domain.ExerciseSource;
import br.com.academia.exercisecatalog.domain.ImportMode;
import br.com.academia.exercisecatalog.report.ImportStatistics;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.batch.infrastructure.item.ExecutionContext;
import org.springframework.batch.infrastructure.item.ItemStreamException;

class ExerciseItemReaderTest {

    @TempDir
    Path dir;

    private final ImportStatistics statistics = new ImportStatistics();

    @BeforeEach
    void setUp() {
        statistics.start(ImportMode.FULL, OffsetDateTime.now());
    }

    private ExerciseItemReader reader() {
        return new ExerciseItemReader(dir, JsonMappers.reader(), statistics);
    }

    private static List<ExerciseSource> readAll(ExerciseItemReader reader) {
        List<ExerciseSource> items = new ArrayList<>();
        ExerciseSource item;
        while ((item = reader.read()) != null) {
            items.add(item);
        }
        return items;
    }

    @Test
    void readsOnlyJsonFilesInNameOrderAndCountsIgnored() throws Exception {
        TestExercises.writeValid(dir, "b2");
        TestExercises.writeValid(dir, "a1");
        TestExercises.write(dir, "C3.JSON", TestExercises.valid("C3"));
        TestExercises.writeRaw(dir, "notas.txt", "não é exercício");
        TestExercises.writeRaw(dir, ".gitkeep", "");
        Files.createDirectory(dir.resolve("subpasta.json"));

        ExerciseItemReader reader = reader();
        reader.open(new ExecutionContext());
        List<ExerciseSource> items = readAll(reader);
        reader.close();

        assertThat(items).extracting(ExerciseSource::fileName).containsExactly("C3.JSON", "a1.json", "b2.json");
        assertThat(statistics.totalFiles()).isEqualTo(3);
        assertThat(statistics.ignoredFiles()).isEqualTo(3);
        assertThat(statistics.processed()).isEqualTo(3);
    }

    @Test
    void deserializesTypedModelAndPreservesAllRawFields() {
        TestExercises.writeValid(dir, "0br45wL");
        ExerciseItemReader reader = reader();
        reader.open(new ExecutionContext());

        ExerciseSource source = reader.read();

        assertThat(source.isReadable()).isTrue();
        assertThat(source.exercise().id()).isEqualTo("0br45wL");
        assertThat(source.exercise().muscles().primary()).containsExactly("GLUTEOS");
        assertThat(source.exercise().translations().translated()).isTrue();
        assertThat(source.raw()).isEqualTo(TestExercises.valid("0br45wL"));
        @SuppressWarnings("unchecked")
        Map<String, Object> translations = (Map<String, Object>) source.raw().get("translations");
        assertThat(translations).containsEntry("reviewed", true).containsEntry("reviewVersion", 1);
    }

    @Test
    void invalidJsonBecomesFailedItemInsteadOfStoppingTheRead() {
        TestExercises.writeRaw(dir, "a.json", "{ \"id\": \"a\", ");
        TestExercises.writeRaw(dir, "b.json", "[1, 2]");
        TestExercises.writeValid(dir, "c");
        ExerciseItemReader reader = reader();
        reader.open(new ExecutionContext());

        List<ExerciseSource> items = readAll(reader);

        assertThat(items).hasSize(3);
        assertThat(items.get(0).isReadable()).isFalse();
        assertThat(items.get(0).readError()).startsWith("JSON inválido");
        assertThat(items.get(1).isReadable()).isFalse();
        assertThat(items.get(2).isReadable()).isTrue();
    }

    @Test
    void typeMismatchIsReportedAsConversionError() {
        Map<String, Object> exercise = TestExercises.valid("a");
        exercise.put("muscles", "GLUTEOS");
        TestExercises.write(dir, "a.json", exercise);
        ExerciseItemReader reader = reader();
        reader.open(new ExecutionContext());

        ExerciseSource source = reader.read();

        assertThat(source.isReadable()).isTrue();
        assertThat(source.exercise()).isNull();
        assertThat(source.conversionError()).startsWith("Estrutura incompatível com o modelo");
    }

    @Test
    void readsContentLazilyOneFileAtATime() {
        TestExercises.writeValid(dir, "a");
        ExerciseItemReader reader = reader();
        reader.open(new ExecutionContext());

        // Alterado depois do open(): o conteúdo só é lido no read().
        Map<String, Object> changed = TestExercises.valid("a");
        changed.put("name", "Nome alterado depois do open");
        TestExercises.write(dir, "a.json", changed);

        assertThat(reader.read().raw()).containsEntry("name", "Nome alterado depois do open");
    }

    @Test
    void missingDirectoryFailsTheStep() {
        ExerciseItemReader reader = new ExerciseItemReader(dir.resolve("nao-existe"), JsonMappers.reader(), statistics);
        assertThatThrownBy(() -> reader.open(new ExecutionContext()))
                .isInstanceOf(ItemStreamException.class)
                .hasMessageContaining("Pasta de origem não encontrada");
    }

    @Test
    void emptyDirectoryProducesNoItems() {
        ExerciseItemReader reader = reader();
        reader.open(new ExecutionContext());
        assertThat(reader.read()).isNull();
        assertThat(statistics.totalFiles()).isZero();
    }
}
