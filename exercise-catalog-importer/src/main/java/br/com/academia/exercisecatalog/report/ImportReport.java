package br.com.academia.exercisecatalog.report;

import br.com.academia.exercisecatalog.domain.ImportMode;
import java.util.List;

/**
 * Relatório de uma execução do Job (um arquivo por execução).
 *
 * <p>Fechamento: {@code created + updated + unchanged + failed = processed} quando o Job conclui.
 * {@code written} indica quantos documentos foram efetivamente gravados (no INCREMENTAL, os
 * {@code unchanged} não são gravados). Os contadores de topo referem-se aos exercícios; os catálogos
 * auxiliares ficam em {@code taxonomy} ({@code null} quando a etapa não foi configurada).
 */
public record ImportReport(
        long executionId,
        String startedAt,
        String finishedAt,
        ImportMode mode,
        String status,
        String sourceDirectory,
        String collection,
        int totalFiles,
        int ignoredFiles,
        int processed,
        int created,
        int updated,
        int unchanged,
        int failed,
        int written,
        List<ImportError> errors,
        TaxonomyReport taxonomy) {

    /** Falhas de exercícios + falhas dos catálogos auxiliares (define o código de saída 2). */
    public int totalFailures() {
        return failed + (taxonomy == null ? 0 : taxonomy.failed());
    }
}
