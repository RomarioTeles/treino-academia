package br.com.academia.exercisecatalog.batch;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.academia.exercisecatalog.config.JsonMappers;
import br.com.academia.exercisecatalog.report.ImportError.Stage;
import br.com.academia.exercisecatalog.report.ImportReport;
import java.nio.file.Files;
import java.nio.file.Path;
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

/** Pasta de origem inexistente: o Job falha, o relatório é gravado e o código de saída é 1. */
@SpringBootTest
class MissingSourceDirectoryJobTest {

    private static final Path REPORTS = createReports();

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("app.exercise-import.source-directory", () -> REPORTS.resolve("nao-existe").toString());
        registry.add("app.exercise-import.report-directory", REPORTS::toString);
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
    ImportJobListener listener;

    @Autowired
    ImportExitCodeGenerator exitCode;

    @Test
    void jobFailsWithReportAndExitCodeOne() throws Exception {
        JobExecution execution = jobOperator.start(exerciseImportJob,
                new JobParametersBuilder().addLong("run", System.nanoTime()).toJobParameters());

        assertThat(execution.getStatus()).isEqualTo(BatchStatus.FAILED);
        assertThat(exitCode.getExitCode()).isEqualTo(ImportExitCodeGenerator.JOB_FAILED);

        ImportReport report = JsonMappers.reader().readValue(listener.lastReport().toFile(), ImportReport.class);
        assertThat(report.status()).isEqualTo("FAILED");
        assertThat(report.errors()).anySatisfy(error -> {
            assertThat(error.stage()).isEqualTo(Stage.JOB);
            assertThat(error.reason()).contains("Pasta de origem não encontrada");
        });
        assertThat(report.failed()).isZero();
    }

    private static Path createReports() {
        try {
            return Files.createTempDirectory("exercise-import-missing-source");
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }
}
