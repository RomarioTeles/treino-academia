package br.com.academia.exercisecatalog.infrastructure.firestore;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import br.com.academia.exercisecatalog.domain.ExerciseDocument;
import br.com.academia.exercisecatalog.sync.CatalogStoreException;
import br.com.academia.exercisecatalog.sync.RemoteState;
import com.google.api.core.ApiFutures;
import com.google.api.gax.grpc.GrpcStatusCode;
import com.google.api.gax.rpc.PermissionDeniedException;
import com.google.api.gax.rpc.UnavailableException;
import com.google.cloud.firestore.CollectionReference;
import com.google.cloud.firestore.DocumentReference;
import com.google.cloud.firestore.DocumentSnapshot;
import com.google.cloud.firestore.Firestore;
import com.google.cloud.firestore.WriteBatch;
import com.google.cloud.firestore.WriteResult;
import io.grpc.Status;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class FirestoreExerciseRepositoryTest {

    private final Firestore firestore = mock(Firestore.class);
    private final CollectionReference collection = mock(CollectionReference.class);
    private final WriteBatch batch = mock(WriteBatch.class);
    private final List<Duration> sleeps = new ArrayList<>();
    private FirestoreExerciseRepository repository;

    @BeforeEach
    void setUp() {
        when(firestore.collection("exercises")).thenReturn(collection);
        when(collection.document(anyString())).thenAnswer(invocation -> {
            DocumentReference reference = mock(DocumentReference.class);
            when(reference.getId()).thenReturn(invocation.getArgument(0));
            return reference;
        });
        when(firestore.batch()).thenReturn(batch);
        when(batch.set(any(DocumentReference.class), anyMap())).thenReturn(batch);
        repository = new FirestoreExerciseRepository(() -> firestore, "exercises", 3, Duration.ofMillis(100),
                sleeps::add);
    }

    private static ExerciseDocument doc(String id) {
        return new ExerciseDocument(id, id + ".json", Map.of("id", id, "active", true), "hash-" + id);
    }

    private static UnavailableException unavailable() {
        return new UnavailableException(new RuntimeException("UNAVAILABLE"), GrpcStatusCode.of(Status.Code.UNAVAILABLE), true);
    }

    @Test
    void savesAllDocumentsInOneBatchWithMetadata() {
        when(batch.commit()).thenReturn(ApiFutures.immediateFuture(List.<WriteResult>of()));

        repository.saveAll(List.of(doc("a"), doc("b")));

        verify(firestore, times(1)).batch();
        verify(batch).set(any(DocumentReference.class),
                eq(Map.of("id", "a", "active", true, "_metadata", Map.of("contentHash", "hash-a"))));
        verify(batch, times(2)).set(any(DocumentReference.class), anyMap());
        verify(batch, times(1)).commit();
    }

    @Test
    void retriesTransientFailuresWithExponentialBackoff() {
        when(batch.commit())
                .thenReturn(ApiFutures.immediateFailedFuture(unavailable()))
                .thenReturn(ApiFutures.immediateFailedFuture(unavailable()))
                .thenReturn(ApiFutures.immediateFuture(List.<WriteResult>of()));

        repository.saveAll(List.of(doc("a")));

        verify(batch, times(3)).commit();
        assertThat(sleeps).containsExactly(Duration.ofMillis(100), Duration.ofMillis(200));
    }

    @Test
    void failsAfterExhaustingRetries() {
        when(batch.commit()).thenReturn(ApiFutures.immediateFailedFuture(unavailable()));

        assertThatThrownBy(() -> repository.saveAll(List.of(doc("a"))))
                .isInstanceOf(CatalogStoreException.class)
                .hasMessageContaining("Falha ao gravar lote de 1 documento(s)")
                .hasMessageContaining("UnavailableException");
        verify(batch, times(4)).commit(); // 1 tentativa + 3 novas tentativas
        assertThat(sleeps).hasSize(3);
    }

    @Test
    void doesNotRetryNonRetryableErrors() {
        PermissionDeniedException denied = new PermissionDeniedException(new RuntimeException("sem permissão"),
                GrpcStatusCode.of(Status.Code.PERMISSION_DENIED), false);
        when(batch.commit()).thenReturn(ApiFutures.immediateFailedFuture(denied));

        assertThatThrownBy(() -> repository.saveAll(List.of(doc("a"))))
                .isInstanceOf(CatalogStoreException.class)
                .hasMessageContaining("PermissionDeniedException");
        verify(batch, times(1)).commit();
        assertThat(sleeps).isEmpty();
    }

    @Test
    void findStatesMapsExistenceAndContentHash() {
        DocumentSnapshot existing = snapshot("a", true, Map.of("contentHash", "h-a"));
        DocumentSnapshot withoutHash = snapshot("b", true, null);
        DocumentSnapshot missing = snapshot("c", false, null);
        when(firestore.getAll(any(DocumentReference[].class)))
                .thenReturn(ApiFutures.immediateFuture(List.of(existing, withoutHash, missing)));

        Map<String, RemoteState> states = repository.findStates(List.of("a", "b", "c"));

        assertThat(states).containsEntry("a", new RemoteState(true, "h-a"))
                .containsEntry("b", new RemoteState(true, null))
                .containsEntry("c", RemoteState.MISSING);
    }

    @Test
    void findStatesRetriesAndThenFails() {
        when(firestore.getAll(any(DocumentReference[].class)))
                .thenReturn(ApiFutures.immediateFailedFuture(unavailable()));

        assertThatThrownBy(() -> repository.findStates(List.of("a")))
                .isInstanceOf(CatalogStoreException.class)
                .hasMessageContaining("Falha ao consultar 1 documento(s)");
        assertThat(sleeps).hasSize(3);
    }

    @Test
    void emptyInputsDoNotCallFirestore() {
        assertThat(repository.findStates(List.of())).isEmpty();
        repository.saveAll(List.of());
        verify(firestore, times(0)).batch();
    }

    private static DocumentSnapshot snapshot(String id, boolean exists, Map<String, Object> metadata) {
        DocumentSnapshot snapshot = mock(DocumentSnapshot.class);
        when(snapshot.getId()).thenReturn(id);
        when(snapshot.exists()).thenReturn(exists);
        when(snapshot.get("_metadata")).thenReturn(metadata);
        return snapshot;
    }
}
