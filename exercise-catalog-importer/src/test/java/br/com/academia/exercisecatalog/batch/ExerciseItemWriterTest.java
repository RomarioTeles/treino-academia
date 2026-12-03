package br.com.academia.exercisecatalog.batch;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyCollection;
import static org.mockito.ArgumentMatchers.anyList;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import br.com.academia.exercisecatalog.domain.ExerciseDocument;
import br.com.academia.exercisecatalog.domain.ImportMode;
import br.com.academia.exercisecatalog.report.ImportError.Stage;
import br.com.academia.exercisecatalog.report.ImportStatistics;
import br.com.academia.exercisecatalog.sync.CatalogStoreException;
import br.com.academia.exercisecatalog.sync.ExerciseCatalogStore;
import br.com.academia.exercisecatalog.sync.RemoteState;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.batch.infrastructure.item.Chunk;

class ExerciseItemWriterTest {

    private final ExerciseCatalogStore store = mock(ExerciseCatalogStore.class);
    private final ImportStatistics statistics = new ImportStatistics();
    private final ExerciseItemWriter writer = new ExerciseItemWriter(store, statistics);

    private static ExerciseDocument doc(String id) {
        return new ExerciseDocument(id, id + ".json", Map.of("id", id), "hash-" + id);
    }

    private static final ExerciseDocument NEW = doc("novo");
    private static final ExerciseDocument CHANGED = doc("alterado");
    private static final ExerciseDocument SAME = doc("igual");

    private void givenRemote() {
        when(store.findStates(anyCollection())).thenReturn(Map.of(
                "alterado", new RemoteState(true, "hash-antigo"),
                "igual", new RemoteState(true, "hash-igual")));
    }

    @Test
    void fullModeWritesEveryDocument() throws Exception {
        statistics.start(ImportMode.FULL, OffsetDateTime.now());
        givenRemote();

        writer.write(new Chunk<>(NEW, CHANGED, SAME));

        verify(store).saveAll(List.of(NEW, CHANGED, SAME));
        assertThat(statistics.created()).isEqualTo(1);
        assertThat(statistics.updated()).isEqualTo(1);
        assertThat(statistics.unchanged()).isEqualTo(1);
        assertThat(statistics.written()).isEqualTo(3);
    }

    @Test
    void incrementalModeSkipsUnchangedDocuments() throws Exception {
        statistics.start(ImportMode.INCREMENTAL, OffsetDateTime.now());
        givenRemote();

        writer.write(new Chunk<>(NEW, CHANGED, SAME));

        verify(store).saveAll(List.of(NEW, CHANGED));
        assertThat(statistics.unchanged()).isEqualTo(1);
        assertThat(statistics.written()).isEqualTo(2);
    }

    @Test
    void writeFailureMarksWrittenItemsAsFailedWithoutThrowing() throws Exception {
        statistics.start(ImportMode.INCREMENTAL, OffsetDateTime.now());
        givenRemote();
        doThrow(new CatalogStoreException("UNAVAILABLE", null)).when(store).saveAll(anyList());

        writer.write(new Chunk<>(NEW, CHANGED, SAME));

        assertThat(statistics.failed()).isEqualTo(2);
        assertThat(statistics.errors()).allSatisfy(error -> {
            assertThat(error.stage()).isEqualTo(Stage.PERSISTENCE);
            assertThat(error.reason()).contains("Falha ao gravar no Firestore").contains("UNAVAILABLE");
        });
        assertThat(statistics.unchanged()).as("não precisava gravar, então não falhou").isEqualTo(1);
        assertThat(statistics.written()).isZero();
    }

    @Test
    void readFailureMarksWholeChunkAsFailed() throws Exception {
        statistics.start(ImportMode.FULL, OffsetDateTime.now());
        when(store.findStates(anyCollection())).thenThrow(new CatalogStoreException("PERMISSION_DENIED", null));

        writer.write(new Chunk<>(NEW, CHANGED));

        verify(store, never()).saveAll(anyList());
        assertThat(statistics.failed()).isEqualTo(2);
        assertThat(statistics.errors()).allSatisfy(error ->
                assertThat(error.reason()).contains("Falha ao consultar o Firestore"));
    }

    @Test
    void laterChunksStillRunAfterAFailedChunk() throws Exception {
        statistics.start(ImportMode.FULL, OffsetDateTime.now());
        when(store.findStates(anyCollection())).thenReturn(Map.of());
        doThrow(new CatalogStoreException("falha", null)).doNothing().when(store).saveAll(anyList());

        writer.write(new Chunk<>(doc("a")));
        writer.write(new Chunk<>(doc("b")));

        assertThat(statistics.failed()).isEqualTo(1);
        assertThat(statistics.created()).isEqualTo(1);
    }

    @Test
    void emptyChunkDoesNothing() throws Exception {
        statistics.start(ImportMode.FULL, OffsetDateTime.now());
        writer.write(new Chunk<>());
        verify(store, never()).findStates(anyCollection());
    }
}
