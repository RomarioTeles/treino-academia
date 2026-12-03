package br.com.academia.exercisecatalog.sync;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.academia.exercisecatalog.domain.ExerciseDocument;
import br.com.academia.exercisecatalog.domain.ImportMode;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

class SyncPlannerTest {

    private static ExerciseDocument doc(String id, String hash) {
        return new ExerciseDocument(id, id + ".json", Map.of("id", id), hash);
    }

    @ParameterizedTest
    @EnumSource(ImportMode.class)
    void missingDocumentIsCreated(ImportMode mode) {
        var decision = SyncPlanner.plan(mode, List.of(doc("a", "h1")), Map.of()).getFirst();
        assertThat(decision.outcome()).isEqualTo(SyncOutcome.CREATED);
        assertThat(decision.write()).isTrue();
    }

    @ParameterizedTest
    @EnumSource(ImportMode.class)
    void differentOrMissingHashIsUpdated(ImportMode mode) {
        var decisions = SyncPlanner.plan(mode, List.of(doc("a", "h1"), doc("b", "h2")),
                Map.of("a", new RemoteState(true, "outro"), "b", new RemoteState(true, null)));
        assertThat(decisions).allSatisfy(decision -> {
            assertThat(decision.outcome()).isEqualTo(SyncOutcome.UPDATED);
            assertThat(decision.write()).isTrue();
        });
    }

    @Test
    void sameHashIsUnchangedAndOnlyRewrittenInFullMode() {
        var remote = Map.of("a", new RemoteState(true, "h1"));
        var full = SyncPlanner.plan(ImportMode.FULL, List.of(doc("a", "h1")), remote).getFirst();
        var incremental = SyncPlanner.plan(ImportMode.INCREMENTAL, List.of(doc("a", "h1")), remote).getFirst();

        assertThat(full.outcome()).isEqualTo(SyncOutcome.UNCHANGED);
        assertThat(full.write()).isTrue();
        assertThat(incremental.outcome()).isEqualTo(SyncOutcome.UNCHANGED);
        assertThat(incremental.write()).isFalse();
    }

    @Test
    void explicitMissingStateIsTreatedAsMissing() {
        var decision = SyncPlanner.plan(ImportMode.INCREMENTAL, List.of(doc("a", "h1")),
                Map.of("a", RemoteState.MISSING)).getFirst();
        assertThat(decision.outcome()).isEqualTo(SyncOutcome.CREATED);
    }
}
