package br.com.academia.exercisecatalog.batch;

import br.com.academia.exercisecatalog.domain.ExerciseDocument;
import br.com.academia.exercisecatalog.domain.ImportMode;
import br.com.academia.exercisecatalog.report.ImportError.Stage;
import br.com.academia.exercisecatalog.report.ImportStatistics;
import br.com.academia.exercisecatalog.sync.CatalogStoreException;
import br.com.academia.exercisecatalog.sync.ExerciseCatalogStore;
import br.com.academia.exercisecatalog.sync.RemoteState;
import br.com.academia.exercisecatalog.sync.SyncPlanner;
import br.com.academia.exercisecatalog.sync.SyncPlanner.Decision;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.batch.infrastructure.item.Chunk;
import org.springframework.batch.infrastructure.item.ItemWriter;

/**
 * Grava um chunk no catálogo: consulta o estado atual (1 leitura em lote), decide o que gravar
 * conforme o modo e grava em um único {@code WriteBatch}.
 *
 * <p>Falhas de persistência (após as novas tentativas do repositório) são registradas para os itens
 * do chunk e <b>não</b> interrompem o Job: os próximos chunks continuam sendo publicados.
 */
public class ExerciseItemWriter implements ItemWriter<ExerciseDocument> {

    private static final Logger log = LoggerFactory.getLogger(ExerciseItemWriter.class);

    private final ExerciseCatalogStore store;
    private final ImportStatistics statistics;

    public ExerciseItemWriter(ExerciseCatalogStore store, ImportStatistics statistics) {
        this.store = store;
        this.statistics = statistics;
    }

    @Override
    public void write(Chunk<? extends ExerciseDocument> chunk) {
        List<ExerciseDocument> documents = List.copyOf(chunk.getItems());
        if (documents.isEmpty()) {
            return;
        }
        ImportMode mode = statistics.mode();

        Map<String, RemoteState> states;
        try {
            states = store.findStates(documents.stream().map(ExerciseDocument::id).toList());
        } catch (CatalogStoreException e) {
            failAll(documents, "Falha ao consultar o Firestore: " + e.getMessage());
            return;
        }

        List<Decision> decisions = SyncPlanner.plan(mode, documents, states);
        List<ExerciseDocument> toWrite = decisions.stream().filter(Decision::write).map(Decision::document).toList();
        try {
            store.saveAll(toWrite);
        } catch (CatalogStoreException e) {
            failAll(toWrite, "Falha ao gravar no Firestore: " + e.getMessage());
            decisions.stream().filter(decision -> !decision.write())
                    .forEach(decision -> statistics.synced(decision.outcome(), false));
            return;
        }
        decisions.forEach(decision -> statistics.synced(decision.outcome(), decision.write()));
        log.info("Chunk de {} exercício(s): {} gravado(s) ({})", documents.size(), toWrite.size(), mode);
    }

    private void failAll(List<ExerciseDocument> documents, String reason) {
        log.error("{} ({} exercício(s) do chunk marcados como falha)", reason, documents.size());
        documents.forEach(document ->
                statistics.itemFailed(document.fileName(), document.id(), Stage.PERSISTENCE, reason));
    }
}
