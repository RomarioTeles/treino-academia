package br.com.academia.exercisecatalog.report;

import br.com.academia.exercisecatalog.domain.ImportMode;
import br.com.academia.exercisecatalog.report.ImportError.Stage;
import br.com.academia.exercisecatalog.report.TaxonomyReport.CollectionSummary;
import br.com.academia.exercisecatalog.sync.SyncOutcome;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Contadores da execução corrente, compartilhados por leitor, processador, escritor e listener.
 * Reiniciados no início de cada Job.
 */
public class ImportStatistics {

    private ImportMode mode;
    private OffsetDateTime startedAt;
    private int totalFiles;
    private int ignoredFiles;
    private int processed;
    private int created;
    private int updated;
    private int unchanged;
    private int written;
    private final List<ImportError> errors = new ArrayList<>();

    /** Catálogos auxiliares; {@code taxonomySource == null} indica que a etapa não foi executada. */
    private String taxonomySource;
    private final Map<String, int[]> taxonomyCounters = new LinkedHashMap<>();
    private final List<ImportError> taxonomyErrors = new ArrayList<>();

    private static final int TOTAL = 0, CREATED = 1, UPDATED = 2, UNCHANGED = 3, FAILED = 4, WRITTEN = 5;

    public synchronized void start(ImportMode mode, OffsetDateTime startedAt) {
        this.mode = mode;
        this.startedAt = startedAt;
        totalFiles = 0;
        ignoredFiles = 0;
        processed = 0;
        created = 0;
        updated = 0;
        unchanged = 0;
        written = 0;
        errors.clear();
        taxonomySource = null;
        taxonomyCounters.clear();
        taxonomyErrors.clear();
    }

    public synchronized void taxonomyStarted(String sourceDirectory) {
        taxonomySource = sourceDirectory;
    }

    public synchronized void taxonomyRead(String collection, int items) {
        counters(collection)[TOTAL] += items;
    }

    public synchronized void taxonomySynced(String collection, SyncOutcome outcome, boolean wasWritten) {
        int[] counters = counters(collection);
        switch (outcome) {
            case CREATED -> counters[CREATED]++;
            case UPDATED -> counters[UPDATED]++;
            case UNCHANGED -> counters[UNCHANGED]++;
        }
        if (wasWritten) {
            counters[WRITTEN]++;
        }
    }

    public synchronized void taxonomyFailed(String collection, String file, String id, Stage stage, String reason) {
        counters(collection)[FAILED]++;
        taxonomyErrors.add(new ImportError(file, id, stage, reason));
    }

    /** Resumo dos catálogos auxiliares, ou {@code null} quando a etapa não foi executada. */
    public synchronized TaxonomyReport taxonomyReport() {
        if (taxonomySource == null) {
            return null;
        }
        Map<String, CollectionSummary> collections = new LinkedHashMap<>();
        taxonomyCounters.forEach((collection, c) -> collections.put(collection,
                new CollectionSummary(c[TOTAL], c[CREATED], c[UPDATED], c[UNCHANGED], c[FAILED], c[WRITTEN])));
        return new TaxonomyReport(taxonomySource, collections, List.copyOf(taxonomyErrors));
    }

    private int[] counters(String collection) {
        return taxonomyCounters.computeIfAbsent(collection, key -> new int[6]);
    }

    public synchronized void sourceListed(int jsonFiles, int ignored) {
        totalFiles = jsonFiles;
        ignoredFiles = ignored;
    }

    public synchronized void itemRead() {
        processed++;
    }

    public synchronized void synced(SyncOutcome outcome, boolean wasWritten) {
        switch (outcome) {
            case CREATED -> created++;
            case UPDATED -> updated++;
            case UNCHANGED -> unchanged++;
        }
        if (wasWritten) {
            written++;
        }
    }

    public synchronized void itemFailed(String file, String exerciseId, Stage stage, String reason) {
        errors.add(new ImportError(file, exerciseId, stage, reason));
    }

    public synchronized void jobFailed(String reason) {
        errors.add(new ImportError(null, null, Stage.JOB, reason));
    }

    public synchronized ImportMode mode() {
        return mode;
    }

    public synchronized OffsetDateTime startedAt() {
        return startedAt;
    }

    public synchronized int totalFiles() {
        return totalFiles;
    }

    public synchronized int ignoredFiles() {
        return ignoredFiles;
    }

    public synchronized int processed() {
        return processed;
    }

    public synchronized int created() {
        return created;
    }

    public synchronized int updated() {
        return updated;
    }

    public synchronized int unchanged() {
        return unchanged;
    }

    public synchronized int written() {
        return written;
    }

    /** Itens com falha (validação ou persistência); falhas do Job não contam como item. */
    public synchronized int failed() {
        return (int) errors.stream().filter(error -> error.stage() != Stage.JOB).count();
    }

    public synchronized List<ImportError> errors() {
        return List.copyOf(errors);
    }
}
