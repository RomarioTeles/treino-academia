package br.com.academia.exercisecatalog.batch;

import br.com.academia.exercisecatalog.domain.ExerciseDocument;
import br.com.academia.exercisecatalog.sync.CatalogStoreException;
import br.com.academia.exercisecatalog.sync.ExerciseCatalogStore;
import br.com.academia.exercisecatalog.sync.RemoteState;
import java.util.ArrayList;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.atomic.AtomicInteger;

/** Catálogo em memória com o mesmo contrato do Firestore (set substitui o documento inteiro). */
public class InMemoryCatalogStore implements ExerciseCatalogStore {

    private final Map<String, Map<String, Object>> documents = new TreeMap<>();
    private final List<Integer> batchSizes = new ArrayList<>();
    private final AtomicInteger writeOperations = new AtomicInteger();
    private volatile String failWritesContaining;

    @Override
    public synchronized Map<String, RemoteState> findStates(Collection<String> ids) {
        Map<String, RemoteState> states = new HashMap<>();
        for (String id : ids) {
            Map<String, Object> document = documents.get(id);
            if (document == null) {
                states.put(id, RemoteState.MISSING);
            } else {
                Object metadata = document.get(ExerciseDocument.METADATA_FIELD);
                String hash = metadata instanceof Map<?, ?> map ? (String) map.get(ExerciseDocument.CONTENT_HASH_FIELD) : null;
                states.put(id, new RemoteState(true, hash));
            }
        }
        return states;
    }

    @Override
    public synchronized void saveAll(List<ExerciseDocument> toSave) {
        if (toSave.isEmpty()) {
            return;
        }
        if (failWritesContaining != null && toSave.stream().anyMatch(d -> d.id().equals(failWritesContaining))) {
            throw new CatalogStoreException("Falha simulada de gravação", null);
        }
        batchSizes.add(toSave.size());
        for (ExerciseDocument document : toSave) {
            documents.put(document.id(), document.firestoreData());
            writeOperations.incrementAndGet();
        }
    }

    public synchronized Map<String, Map<String, Object>> snapshot() {
        return new TreeMap<>(documents);
    }

    public synchronized List<Integer> batchSizes() {
        return List.copyOf(batchSizes);
    }

    public int writeOperations() {
        return writeOperations.get();
    }

    public synchronized void put(String id, Map<String, Object> document) {
        documents.put(id, document);
    }

    public void failWritesContaining(String id) {
        this.failWritesContaining = id;
    }

    public synchronized void reset() {
        documents.clear();
        batchSizes.clear();
        writeOperations.set(0);
        failWritesContaining = null;
    }
}
