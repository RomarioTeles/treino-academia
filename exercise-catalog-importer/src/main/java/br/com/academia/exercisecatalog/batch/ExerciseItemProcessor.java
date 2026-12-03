package br.com.academia.exercisecatalog.batch;

import br.com.academia.exercisecatalog.domain.ContentHasher;
import br.com.academia.exercisecatalog.domain.ExerciseDocument;
import br.com.academia.exercisecatalog.domain.ExerciseSource;
import br.com.academia.exercisecatalog.domain.ExerciseValidator;
import br.com.academia.exercisecatalog.report.ImportError.Stage;
import br.com.academia.exercisecatalog.report.ImportStatistics;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.batch.infrastructure.item.ItemProcessor;

/**
 * Valida o exercício e monta o documento a gravar.
 *
 * <p>Itens inválidos são registrados no relatório e descartados (retorno {@code null}, que o Spring
 * Batch conta como "filtrado"). Nenhum valor é traduzido ou alterado; apenas {@code active: true} é
 * acrescentado quando ausente.
 */
public class ExerciseItemProcessor implements ItemProcessor<ExerciseSource, ExerciseDocument> {

    /** Limite de tamanho de documento do Firestore (1 MiB), com margem para metadados e índices. */
    static final int MAX_DOCUMENT_BYTES = 1_000_000;

    private static final Logger log = LoggerFactory.getLogger(ExerciseItemProcessor.class);

    private final ExerciseValidator validator;
    private final ContentHasher hasher;
    private final ImportStatistics statistics;

    public ExerciseItemProcessor(ExerciseValidator validator, ContentHasher hasher, ImportStatistics statistics) {
        this.validator = validator;
        this.hasher = hasher;
        this.statistics = statistics;
    }

    @Override
    public ExerciseDocument process(ExerciseSource source) {
        if (!source.isReadable()) {
            return reject(source, source.readError());
        }
        List<String> violations = validator.validate(source.fileName(), source.raw());
        if (!violations.isEmpty()) {
            return reject(source, String.join("; ", violations));
        }
        if (source.exercise() == null) {
            return reject(source, source.conversionError());
        }

        Map<String, Object> data = new LinkedHashMap<>(source.raw());
        data.putIfAbsent("active", Boolean.TRUE);

        int size = hasher.canonicalBytes(data).length;
        if (size > MAX_DOCUMENT_BYTES) {
            return reject(source, "documento excede o limite de tamanho do Firestore (" + size + " bytes)");
        }
        return new ExerciseDocument(source.exercise().id(), source.fileName(), data, hasher.hash(data));
    }

    private ExerciseDocument reject(ExerciseSource source, String reason) {
        log.warn("Arquivo {} rejeitado: {}", source.fileName(), reason);
        statistics.itemFailed(source.fileName(), source.declaredId(), Stage.VALIDATION, reason);
        return null;
    }
}
