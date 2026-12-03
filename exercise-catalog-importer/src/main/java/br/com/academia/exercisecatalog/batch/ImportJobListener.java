package br.com.academia.exercisecatalog.batch;

import br.com.academia.exercisecatalog.config.ImportProperties;
import br.com.academia.exercisecatalog.domain.ImportMode;
import br.com.academia.exercisecatalog.report.ImportReport;
import br.com.academia.exercisecatalog.report.ImportReportWriter;
import br.com.academia.exercisecatalog.report.ImportStatistics;
import br.com.academia.exercisecatalog.report.TaxonomyReport;
import java.io.IOException;
import java.nio.file.Path;
import java.time.OffsetDateTime;
import java.util.Locale;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.batch.core.BatchStatus;
import org.springframework.batch.core.ExitStatus;
import org.springframework.batch.core.job.JobExecution;
import org.springframework.batch.core.listener.JobExecutionListener;

/**
 * Inicia as estatísticas, grava o relatório ao final (inclusive quando o Job falha) e define o
 * código de saída.
 *
 * <p>O modo efetivo é o parâmetro de Job {@code mode}, se informado, ou {@code app.exercise-import.mode}.
 */
public class ImportJobListener implements JobExecutionListener {

    public static final String MODE_PARAMETER = "mode";
    public static final String COMPLETED_WITH_FAILURES = "COMPLETED_WITH_FAILURES";

    private static final Logger log = LoggerFactory.getLogger(ImportJobListener.class);

    private final ImportProperties properties;
    private final ImportStatistics statistics;
    private final ImportReportWriter reportWriter;
    private final ImportExitCodeGenerator exitCodeGenerator;
    private volatile Path lastReport;

    public ImportJobListener(ImportProperties properties, ImportStatistics statistics, ImportReportWriter reportWriter,
            ImportExitCodeGenerator exitCodeGenerator) {
        this.properties = properties;
        this.statistics = statistics;
        this.reportWriter = reportWriter;
        this.exitCodeGenerator = exitCodeGenerator;
    }

    @Override
    public void beforeJob(JobExecution jobExecution) {
        ImportMode mode = resolveMode(jobExecution.getJobParameters().getString(MODE_PARAMETER));
        statistics.start(mode, OffsetDateTime.now());
        log.info("Importação iniciada: modo={}, origem={}, coleção={}, chunk={}", mode,
                properties.sourceDirectory().toAbsolutePath(), properties.collection(), properties.chunkSize());
    }

    @Override
    public void afterJob(JobExecution jobExecution) {
        // Listeners não devem lançar exceções (Spring Batch 6): erros aqui são tratados localmente.
        try {
            if (jobExecution.getStatus() != BatchStatus.COMPLETED) {
                jobExecution.getAllFailureExceptions().forEach(error -> statistics.jobFailed(describe(error)));
            }
            OffsetDateTime finishedAt = OffsetDateTime.now();
            ImportReport report = buildReport(jobExecution, finishedAt);

            if (jobExecution.getStatus() == BatchStatus.COMPLETED && report.totalFailures() > 0) {
                jobExecution.setExitStatus(new ExitStatus(COMPLETED_WITH_FAILURES,
                        report.totalFailures() + " item(ns) com falha"));
                exitCodeGenerator.setExitCode(ImportExitCodeGenerator.COMPLETED_WITH_FAILURES);
            } else if (jobExecution.getStatus() != BatchStatus.COMPLETED) {
                exitCodeGenerator.setExitCode(ImportExitCodeGenerator.JOB_FAILED);
            } else {
                exitCodeGenerator.setExitCode(ImportExitCodeGenerator.SUCCESS);
            }

            lastReport = reportWriter.write(report, finishedAt);
            log.info("Importação {}: arquivos={}, processados={}, criados={}, atualizados={}, sem alteração={}, "
                            + "gravados={}, falhas={}. Relatório: {}",
                    report.status(), report.totalFiles(), report.processed(), report.created(), report.updated(),
                    report.unchanged(), report.written(), report.failed(), lastReport.toAbsolutePath());
            if (report.taxonomy() != null) {
                report.taxonomy().collections().forEach((collection, summary) -> log.info(
                        "Catálogo {}: total={}, criados={}, atualizados={}, sem alteração={}, gravados={}, falhas={}",
                        collection, summary.total(), summary.created(), summary.updated(), summary.unchanged(),
                        summary.written(), summary.failed()));
            }
        } catch (IOException | RuntimeException e) {
            log.error("Não foi possível gravar o relatório da importação", e);
            exitCodeGenerator.setExitCode(ImportExitCodeGenerator.JOB_FAILED);
        }
    }

    /** Caminho do último relatório gravado (útil para testes e logs). */
    public Path lastReport() {
        return lastReport;
    }

    private ImportReport buildReport(JobExecution jobExecution, OffsetDateTime finishedAt) {
        TaxonomyReport taxonomy = statistics.taxonomyReport();
        int failures = statistics.failed() + (taxonomy == null ? 0 : taxonomy.failed());
        String status = jobExecution.getStatus() == BatchStatus.COMPLETED && failures > 0
                ? COMPLETED_WITH_FAILURES
                : jobExecution.getStatus().name();
        return new ImportReport(
                jobExecution.getId(),
                statistics.startedAt().toString(),
                finishedAt.toString(),
                statistics.mode(),
                status,
                properties.sourceDirectory().toAbsolutePath().normalize().toString(),
                properties.collection(),
                statistics.totalFiles(),
                statistics.ignoredFiles(),
                statistics.processed(),
                statistics.created(),
                statistics.updated(),
                statistics.unchanged(),
                statistics.failed(),
                statistics.written(),
                statistics.errors(),
                taxonomy);
    }

    private ImportMode resolveMode(String parameter) {
        if (parameter == null || parameter.isBlank()) {
            return properties.mode();
        }
        try {
            return ImportMode.valueOf(parameter.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("Parâmetro mode inválido: \"" + parameter + "\" (use FULL ou INCREMENTAL)");
        }
    }

    private static String describe(Throwable error) {
        Throwable root = error;
        while (root.getCause() != null && root.getCause() != root) {
            root = root.getCause();
        }
        String message = error.getMessage();
        String rootMessage = root == error ? "" : " (causa: " + root.getClass().getSimpleName() + ": " + root.getMessage() + ")";
        return error.getClass().getSimpleName() + ": " + message + rootMessage;
    }
}
