package br.com.academia.exercisecatalog.it;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.academia.exercisecatalog.TestExercises;
import br.com.academia.exercisecatalog.batch.ImportJobListener;
import br.com.academia.exercisecatalog.config.JsonMappers;
import br.com.academia.exercisecatalog.report.ImportReport;
import com.google.cloud.Timestamp;
import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.Firestore;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.atomic.AtomicLong;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.batch.core.BatchStatus;
import org.springframework.batch.core.job.Job;
import org.springframework.batch.core.job.JobExecution;
import org.springframework.batch.core.job.parameters.JobParametersBuilder;
import org.springframework.batch.core.launch.JobOperator;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

/**
 * Integração real com o Firestore Emulator (Admin SDK + WriteBatch + getAll).
 *
 * <p>Executar com: {@code npx firebase-tools emulators:exec --only firestore --project demo-exercise-catalog "mvn verify"}
 */
@EnabledIfEnvironmentVariable(named = "FIRESTORE_EMULATOR_HOST", matches = ".+")
@SpringBootTest(properties = {
        "firebase.project-id=" + EmulatorSupport.PROJECT_ID,
        "firebase.credentials-path=",
        "app.exercise-import.chunk-size=10"
})
class FirestoreImportIT {

    private static final Path ROOT = createRoot();
    private static final Path SOURCE = ROOT.resolve("pt-BR");
    private static final AtomicLong RUN = new AtomicLong();
    private static final int VALID = 25;

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("app.exercise-import.source-directory", SOURCE::toString);
        registry.add("app.exercise-import.report-directory", () -> ROOT.resolve("reports").toString());
    }

    @Autowired
    JobOperator jobOperator;

    @Autowired
    Job exerciseImportJob;

    @Autowired
    Firestore firestore;

    @Autowired
    ImportJobListener listener;

    @BeforeEach
    void setUp() throws Exception {
        EmulatorSupport.clearData();
        deleteRecursively(SOURCE);
        for (int i = 0; i < VALID; i++) {
            TestExercises.writeValid(SOURCE, "it%03d".formatted(i));
        }
        TestExercises.writeRaw(SOURCE, "invalido.json", "{\"id\": \"invalido\"}");
    }

    private ImportReport run(String mode) throws Exception {
        JobExecution execution = jobOperator.start(exerciseImportJob, new JobParametersBuilder()
                .addString(ImportJobListener.MODE_PARAMETER, mode)
                .addLong("run", RUN.incrementAndGet())
                .toJobParameters());
        assertThat(execution.getStatus()).isEqualTo(BatchStatus.COMPLETED);
        return JsonMappers.reader().readValue(listener.lastReport().toFile(), ImportReport.class);
    }

    private List<DocumentSnapshot> allDocuments() throws Exception {
        return List.copyOf(firestore.collection("exercises").get().get().getDocuments());
    }

    private DocumentSnapshot document(String id) throws Exception {
        return firestore.collection("exercises").document(id).get().get();
    }

    @Test
    void fullImportCreatesOneDocumentPerExerciseWithOriginalIdAndStructure() throws Exception {
        ImportReport report = run("FULL");

        assertThat(report.created()).isEqualTo(VALID);
        assertThat(report.failed()).isEqualTo(1);
        assertThat(allDocuments()).hasSize(VALID)
                .extracting(DocumentSnapshot::getId)
                .allSatisfy(id -> assertThat(id).matches("it\\d{3}"));

        Map<String, Object> data = document("it005").getData();
        Map<String, Object> expected = new LinkedHashMap<>(TestExercises.valid("it005"));
        expected.put("active", true);
        // O Firestore devolve inteiros como Long; o restante deve ser idêntico ao JSON.
        @SuppressWarnings("unchecked")
        Map<String, Object> translations = new LinkedHashMap<>((Map<String, Object>) expected.get("translations"));
        translations.put("reviewVersion", 1L);
        expected.put("translations", translations);
        assertThat(data).containsAllEntriesOf(expected);
        assertThat(data.keySet()).containsExactlyInAnyOrderElementsOf(
                Stream.concat(expected.keySet().stream(), Stream.of("_metadata")).toList());
        assertThat(document("it005").getString("_metadata.contentHash")).matches("^[0-9a-f]{64}$");
        assertThat(document("invalido").exists()).isFalse();
    }

    @Test
    void rerunDoesNotDuplicateAndIncrementalDoesNotWriteUnchangedDocuments() throws Exception {
        run("FULL");
        Timestamp updateTimeAfterFull = document("it001").getUpdateTime();

        ImportReport secondFull = run("FULL");
        assertThat(allDocuments()).hasSize(VALID);
        assertThat(secondFull.unchanged()).isEqualTo(VALID);

        Timestamp updateTimeAfterSecondFull = document("it001").getUpdateTime();
        ImportReport incremental = run("INCREMENTAL");

        assertThat(incremental.unchanged()).isEqualTo(VALID);
        assertThat(incremental.written()).isZero();
        assertThat(document("it001").getUpdateTime())
                .as("INCREMENTAL não regrava documento inalterado").isEqualTo(updateTimeAfterSecondFull);
        assertThat(updateTimeAfterFull).isNotNull();
        assertThat(allDocuments()).hasSize(VALID);
    }

    @Test
    void incrementalUpdatesOnlyChangedDocumentsAndKeepsRemovedOnes() throws Exception {
        run("FULL");
        Timestamp untouchedBefore = document("it002").getUpdateTime();

        Map<String, Object> changed = TestExercises.valid("it001");
        changed.put("name", "Nome revisado no JSON");
        TestExercises.write(SOURCE, "it001.json", changed);
        Files.delete(SOURCE.resolve("it003.json"));

        ImportReport report = run("INCREMENTAL");

        assertThat(report.updated()).isEqualTo(1);
        assertThat(report.written()).isEqualTo(1);
        assertThat(document("it001").getString("name")).isEqualTo("Nome revisado no JSON");
        assertThat(document("it002").getUpdateTime()).isEqualTo(untouchedBefore);
        assertThat(document("it003").exists()).as("removido localmente, preservado no Firestore").isTrue();
        assertThat(allDocuments()).hasSize(VALID);
    }

    @Test
    void fullRestoresDocumentsEditedOutsideTheImporter() throws Exception {
        run("FULL");
        firestore.collection("exercises").document("it004").update("name", "editado no console").get();

        ImportReport report = run("FULL");

        assertThat(document("it004").getString("name")).isEqualTo(TestExercises.valid("it004").get("name"));
        assertThat(report.unchanged()).as("o hash armazenado não mudou com a edição manual").isEqualTo(VALID);
    }

    private static Path createRoot() {
        try {
            return Files.createTempDirectory("exercise-import-it");
        } catch (IOException e) {
            throw new IllegalStateException(e);
        }
    }

    private static void deleteRecursively(Path path) throws IOException {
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
