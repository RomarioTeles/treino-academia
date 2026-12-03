package br.com.academia.exercisecatalog.batch;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.academia.exercisecatalog.TestExercises;
import br.com.academia.exercisecatalog.config.JsonMappers;
import br.com.academia.exercisecatalog.report.ImportError.Stage;
import br.com.academia.exercisecatalog.report.ImportReport;
import br.com.academia.exercisecatalog.sync.ExerciseCatalogStore;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Comparator;
import java.util.Map;
import java.util.concurrent.atomic.AtomicLong;
import java.util.stream.Stream;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.batch.core.BatchStatus;
import org.springframework.batch.core.job.Job;
import org.springframework.batch.core.job.JobExecution;
import org.springframework.batch.core.job.parameters.JobParametersBuilder;
import org.springframework.batch.core.launch.JobOperator;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/**
 * Job completo (reader → processor → writer → relatório) com catálogo em memória.
 * Não usa Firestore nem credenciais.
 */
@SpringBootTest
class ExerciseImportJobTest {

    private static final Path ROOT = createRoot();
    private static final Path SOURCE = ROOT.resolve("pt-BR");
    private static final Path REPORTS = ROOT.resolve("reports");
    private static final AtomicLong RUN = new AtomicLong();
    private static final int VALID = 250;

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("app.exercise-import.source-directory", SOURCE::toString);
        registry.add("app.exercise-import.report-directory", REPORTS::toString);
        registry.add("app.exercise-import.chunk-size", () -> "100");
    }

    @TestConfiguration
    static class Config {
        @Bean
        @Primary
        InMemoryCatalogStore inMemoryCatalogStore() {
            return new InMemoryCatalogStore();
        }
    }

    @Autowired
    JobOperator jobOperator;

    @Autowired
    Job exerciseImportJob;

    @Autowired
    InMemoryCatalogStore store;

    @Autowired
    ExerciseCatalogStore injectedStore;

    @Autowired
    ImportJobListener listener;

    @Autowired
    ImportExitCodeGenerator exitCode;

    @BeforeEach
    void prepareSource() throws IOException {
        store.reset();
        deleteRecursively(SOURCE);
        for (int i = 0; i < VALID; i++) {
            TestExercises.writeValid(SOURCE, "ex%04d".formatted(i));
        }
        TestExercises.write(SOURCE, "id-errado.json", TestExercises.valid("outro-id"));
        TestExercises.writeRaw(SOURCE, "quebrado.json", "{ isto não é json");
        TestExercises.writeRaw(SOURCE, "LEIA-ME.txt", "ignorado");
    }

    @AfterAll
    static void cleanUp() throws IOException {
        deleteRecursively(ROOT);
    }

    private JobExecution run(String mode) throws Exception {
        return jobOperator.start(exerciseImportJob, new JobParametersBuilder()
                .addString(ImportJobListener.MODE_PARAMETER, mode)
                .addLong("run", RUN.incrementAndGet())
                .toJobParameters());
    }

    private ImportReport lastReport() throws IOException {
        return JsonMappers.reader().readValue(listener.lastReport().toFile(), ImportReport.class);
    }

    @Test
    void usesTheInMemoryStoreInsteadOfFirestore() {
        assertThat(injectedStore).isSameAs(store);
    }

    @Test
    void fullImportProcessesAllFilesInChunksAndReportsFailures() throws Exception {
        JobExecution execution = run("FULL");

        assertThat(execution.getStatus()).isEqualTo(BatchStatus.COMPLETED);
        assertThat(execution.getExitStatus().getExitCode()).isEqualTo(ImportJobListener.COMPLETED_WITH_FAILURES);
        assertThat(exitCode.getExitCode()).isEqualTo(ImportExitCodeGenerator.COMPLETED_WITH_FAILURES);

        // 252 itens lidos em chunks de 100 → 3 lotes; os 2 inválidos são filtrados antes da gravação.
        assertThat(store.batchSizes()).hasSize(3);
        assertThat(store.batchSizes().stream().mapToInt(Integer::intValue).sum()).isEqualTo(VALID);
        assertThat(store.batchSizes()).allSatisfy(size -> assertThat(size).isLessThanOrEqualTo(100));
        assertThat(store.snapshot()).hasSize(VALID).containsKey("ex0000");

        ImportReport report = lastReport();
        assertThat(report.mode().name()).isEqualTo("FULL");
        assertThat(report.status()).isEqualTo(ImportJobListener.COMPLETED_WITH_FAILURES);
        assertThat(report.totalFiles()).isEqualTo(VALID + 2);
        assertThat(report.ignoredFiles()).isEqualTo(1);
        assertThat(report.processed()).isEqualTo(VALID + 2);
        assertThat(report.created()).isEqualTo(VALID);
        assertThat(report.updated()).isZero();
        assertThat(report.unchanged()).isZero();
        assertThat(report.failed()).isEqualTo(2);
        assertThat(report.created() + report.updated() + report.unchanged() + report.failed())
                .isEqualTo(report.processed());
        assertThat(report.errors()).extracting(e -> e.file())
                .containsExactlyInAnyOrder("id-errado.json", "quebrado.json");
        assertThat(report.errors()).allSatisfy(e -> assertThat(e.stage()).isEqualTo(Stage.VALIDATION));
        assertThat(report.startedAt()).isNotBlank();
        assertThat(report.finishedAt()).isNotBlank();
        assertThat(listener.lastReport().getParent()).isEqualTo(REPORTS);
    }

    @Test
    void documentPreservesJsonStructureWithActiveAndMetadata() throws Exception {
        run("FULL");

        Map<String, Object> document = store.snapshot().get("ex0007");
        Map<String, Object> expected = new java.util.LinkedHashMap<>(TestExercises.valid("ex0007"));
        expected.put("active", true);
        assertThat(document).containsAllEntriesOf(expected);
        assertThat(document.keySet()).containsExactlyInAnyOrderElementsOf(
                Stream.concat(expected.keySet().stream(), Stream.of("_metadata")).toList());
        assertThat(document.get("_metadata")).isInstanceOfSatisfying(Map.class,
                metadata -> assertThat(metadata).containsOnlyKeys("contentHash"));
    }

    @Test
    void rerunningFullIsIdempotent() throws Exception {
        run("FULL");
        Map<String, Map<String, Object>> first = store.snapshot();

        run("FULL");
        ImportReport second = lastReport();

        assertThat(store.snapshot()).isEqualTo(first).hasSize(VALID);
        assertThat(second.created()).isZero();
        assertThat(second.unchanged()).isEqualTo(VALID);
        assertThat(second.written()).as("FULL regrava todos").isEqualTo(VALID);
    }

    @Test
    void incrementalSkipsUnchangedAndWritesOnlyNewOrChanged() throws Exception {
        run("FULL");
        Map<String, Map<String, Object>> afterFull = store.snapshot();
        int writesAfterFull = store.writeOperations();

        run("INCREMENTAL");
        ImportReport unchangedRun = lastReport();
        assertThat(store.writeOperations()).as("nenhuma gravação desnecessária").isEqualTo(writesAfterFull);
        assertThat(store.snapshot()).isEqualTo(afterFull);
        assertThat(unchangedRun.unchanged()).isEqualTo(VALID);
        assertThat(unchangedRun.written()).isZero();

        Map<String, Object> changed = TestExercises.valid("ex0001");
        changed.put("name", "Nome revisado");
        TestExercises.write(SOURCE, "ex0001.json", changed);
        TestExercises.writeValid(SOURCE, "novo0001");

        run("INCREMENTAL");
        ImportReport changedRun = lastReport();
        assertThat(changedRun.created()).isEqualTo(1);
        assertThat(changedRun.updated()).isEqualTo(1);
        assertThat(changedRun.unchanged()).isEqualTo(VALID - 1);
        assertThat(changedRun.written()).isEqualTo(2);
        assertThat(store.writeOperations()).isEqualTo(writesAfterFull + 2);
        assertThat(store.snapshot().get("ex0001")).containsEntry("name", "Nome revisado");
    }

    @Test
    void documentsRemovedLocallyAreNotDeleted() throws Exception {
        run("FULL");
        Files.delete(SOURCE.resolve("ex0003.json"));

        run("FULL");

        assertThat(store.snapshot()).containsKey("ex0003").hasSize(VALID);
        assertThat(lastReport().processed()).isEqualTo(VALID + 1);
    }

    @Test
    void persistenceFailureIsReportedAndOtherChunksContinue() throws Exception {
        store.failWritesContaining("ex0150"); // falha o segundo chunk (ex0099..ex0198, aprox.)

        JobExecution execution = run("FULL");
        ImportReport report = lastReport();

        assertThat(execution.getStatus()).isEqualTo(BatchStatus.COMPLETED);
        assertThat(report.errors()).filteredOn(e -> e.stage() == Stage.PERSISTENCE).isNotEmpty()
                .allSatisfy(e -> assertThat(e.reason()).contains("Falha simulada de gravação"));
        assertThat(store.snapshot()).isNotEmpty().doesNotContainKey("ex0150");
        assertThat(report.created() + report.failed()).isEqualTo(report.processed());
        assertThat(exitCode.getExitCode()).isEqualTo(ImportExitCodeGenerator.COMPLETED_WITH_FAILURES);
    }

    @Test
    void cleanSourceCompletesWithExitCodeZero() throws Exception {
        Files.delete(SOURCE.resolve("id-errado.json"));
        Files.delete(SOURCE.resolve("quebrado.json"));

        JobExecution execution = run("FULL");

        assertThat(execution.getExitStatus().getExitCode()).isEqualTo("COMPLETED");
        assertThat(exitCode.getExitCode()).isEqualTo(ImportExitCodeGenerator.SUCCESS);
        assertThat(lastReport().failed()).isZero();
    }

    private static Path createRoot() {
        try {
            return Files.createTempDirectory("exercise-import-job-test");
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    static void deleteRecursively(Path path) throws IOException {
        if (!Files.exists(path)) {
            return;
        }
        try (Stream<Path> walk = Files.walk(path)) {
            for (Path p : walk.sorted(Comparator.reverseOrder()).toList()) {
                Files.delete(p);
            }
        }
    }
}
