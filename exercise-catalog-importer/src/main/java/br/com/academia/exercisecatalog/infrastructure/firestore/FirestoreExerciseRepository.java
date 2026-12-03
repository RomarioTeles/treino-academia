package br.com.academia.exercisecatalog.infrastructure.firestore;

import br.com.academia.exercisecatalog.domain.ExerciseDocument;
import br.com.academia.exercisecatalog.sync.CatalogStoreException;
import br.com.academia.exercisecatalog.sync.ExerciseCatalogStore;
import br.com.academia.exercisecatalog.sync.RemoteState;
import com.google.api.gax.rpc.ApiException;
import com.google.cloud.BaseServiceException;
import com.google.cloud.firestore.CollectionReference;
import com.google.cloud.firestore.DocumentReference;
import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.Firestore;
import com.google.cloud.firestore.WriteBatch;
import java.time.Duration;
import java.util.Collection;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutionException;
import java.util.function.Supplier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Persistência do catálogo no Cloud Firestore.
 *
 * <ul>
 *   <li>Leitura do estado atual: um {@code getAll} por chunk.</li>
 *   <li>Gravação: um {@link WriteBatch} por chunk, com {@code set} (cria ou substitui por completo).</li>
 *   <li>Falhas: novas tentativas com espera exponencial; erros não recuperáveis (ex.: permissão negada)
 *       não são repetidos.</li>
 * </ul>
 */
public class FirestoreExerciseRepository implements ExerciseCatalogStore {

    private static final Logger log = LoggerFactory.getLogger(FirestoreExerciseRepository.class);

    /** Abstração da espera entre tentativas (substituível nos testes). */
    @FunctionalInterface
    public interface Sleeper {
        void sleep(Duration duration) throws InterruptedException;
    }

    private final Supplier<Firestore> firestore;
    private final String collection;
    private final int maxRetries;
    private final Duration backoff;
    private final Sleeper sleeper;

    public FirestoreExerciseRepository(Supplier<Firestore> firestore, String collection, int maxRetries,
            Duration backoff) {
        this(firestore, collection, maxRetries, backoff, duration -> Thread.sleep(duration.toMillis()));
    }

    public FirestoreExerciseRepository(Supplier<Firestore> firestore, String collection, int maxRetries,
            Duration backoff, Sleeper sleeper) {
        this.firestore = firestore;
        this.collection = collection;
        this.maxRetries = maxRetries;
        this.backoff = backoff;
        this.sleeper = sleeper;
    }

    @Override
    public Map<String, RemoteState> findStates(Collection<String> ids) {
        if (ids.isEmpty()) {
            return Map.of();
        }
        CollectionReference reference = firestore.get().collection(collection);
        DocumentReference[] refs = ids.stream().map(reference::document).toArray(DocumentReference[]::new);
        List<DocumentSnapshot> snapshots = withRetry("consultar " + ids.size() + " documento(s)",
                () -> firestore.get().getAll(refs).get());

        Map<String, RemoteState> states = new HashMap<>();
        for (DocumentSnapshot snapshot : snapshots) {
            states.put(snapshot.getId(), snapshot.exists()
                    ? new RemoteState(true, contentHashOf(snapshot))
                    : RemoteState.MISSING);
        }
        return states;
    }

    @Override
    public void saveAll(List<ExerciseDocument> documents) {
        if (documents.isEmpty()) {
            return;
        }
        withRetry("gravar lote de " + documents.size() + " documento(s)", () -> {
            Firestore db = firestore.get();
            WriteBatch batch = db.batch();
            CollectionReference reference = db.collection(collection);
            for (ExerciseDocument document : documents) {
                batch.set(reference.document(document.id()), document.firestoreData());
            }
            return batch.commit().get();
        });
    }

    private static String contentHashOf(DocumentSnapshot snapshot) {
        Object metadata = snapshot.get(ExerciseDocument.METADATA_FIELD);
        if (metadata instanceof Map<?, ?> map && map.get(ExerciseDocument.CONTENT_HASH_FIELD) instanceof String hash) {
            return hash;
        }
        return null;
    }

    private <T> T withRetry(String action, Callable<T> operation) {
        Exception last = null;
        for (int attempt = 0; attempt <= maxRetries; attempt++) {
            try {
                return operation.call();
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                throw new CatalogStoreException("Interrompido ao " + action, e);
            } catch (Exception e) {
                last = e;
                Throwable cause = rootCause(e);
                if (!isRetryable(cause) || attempt == maxRetries) {
                    break;
                }
                Duration wait = backoff.multipliedBy(1L << attempt);
                log.warn("Falha ao {} (tentativa {}/{}): {}. Nova tentativa em {} ms",
                        action, attempt + 1, maxRetries + 1, describe(cause), wait.toMillis());
                try {
                    sleeper.sleep(wait);
                } catch (InterruptedException interrupted) {
                    Thread.currentThread().interrupt();
                    throw new CatalogStoreException("Interrompido ao " + action, interrupted);
                }
            }
        }
        throw new CatalogStoreException("Falha ao " + action + ": " + describe(rootCause(last)), last);
    }

    static boolean isRetryable(Throwable cause) {
        if (cause instanceof ApiException apiException) {
            return apiException.isRetryable();
        }
        if (cause instanceof BaseServiceException serviceException) {
            return serviceException.isRetryable();
        }
        return true;
    }

    /** Remove os {@link ExecutionException} dos futures e prioriza a exceção do Google Cloud na cadeia. */
    private static Throwable rootCause(Throwable error) {
        Throwable current = error;
        while (current instanceof ExecutionException && current.getCause() != null) {
            current = current.getCause();
        }
        for (Throwable t = current; t != null; t = t.getCause() == t ? null : t.getCause()) {
            if (t instanceof ApiException || t instanceof BaseServiceException) {
                return t;
            }
        }
        return current;
    }

    private static String describe(Throwable error) {
        String message = error.getMessage();
        return error.getClass().getSimpleName() + (message == null || message.isBlank() ? "" : ": " + message);
    }
}
