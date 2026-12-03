package br.com.academia.exercisecatalog.report;

import java.util.List;
import java.util.Map;

/**
 * Resultado da importação dos catálogos auxiliares (bodyParts, equipment, muscles).
 *
 * @param sourceDirectory pasta de origem dos arquivos de catálogo
 * @param collections resumo por coleção, na ordem de importação
 * @param errors falhas dos catálogos (não entram nos contadores de exercícios)
 */
public record TaxonomyReport(String sourceDirectory, Map<String, CollectionSummary> collections,
        List<ImportError> errors) {

    /** Fechamento: {@code created + updated + unchanged + failed = total}. */
    public record CollectionSummary(int total, int created, int updated, int unchanged, int failed, int written) {
    }

    public int failed() {
        return errors.size();
    }
}
