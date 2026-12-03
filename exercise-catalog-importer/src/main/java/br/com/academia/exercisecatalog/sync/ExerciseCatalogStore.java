package br.com.academia.exercisecatalog.sync;

import br.com.academia.exercisecatalog.domain.ExerciseDocument;
import java.util.Collection;
import java.util.List;
import java.util.Map;

/**
 * Porta de persistência do catálogo. Não há operação de exclusão por decisão de projeto: documentos
 * removidos da origem são preservados.
 */
public interface ExerciseCatalogStore {

    /**
     * Estado atual dos documentos informados (uma leitura em lote).
     *
     * @return mapa id → estado; ids sem documento podem estar ausentes ou com {@link RemoteState#MISSING}
     * @throws CatalogStoreException quando a leitura falha após as novas tentativas
     */
    Map<String, RemoteState> findStates(Collection<String> ids);

    /**
     * Grava (cria ou substitui) os documentos de forma atômica, em um único lote.
     *
     * @throws CatalogStoreException quando a gravação falha após as novas tentativas
     */
    void saveAll(List<ExerciseDocument> documents);
}
