package br.com.academia.exercisecatalog.sync;

import br.com.academia.exercisecatalog.domain.ExerciseDocument;
import br.com.academia.exercisecatalog.domain.ImportMode;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * Decide o que gravar (função pura, sem acesso ao Firestore).
 *
 * <table>
 *   <caption>Regras</caption>
 *   <tr><th>Estado remoto</th><th>FULL</th><th>INCREMENTAL</th></tr>
 *   <tr><td>inexistente</td><td>grava (CREATED)</td><td>grava (CREATED)</td></tr>
 *   <tr><td>hash diferente/ausente</td><td>grava (UPDATED)</td><td>grava (UPDATED)</td></tr>
 *   <tr><td>mesmo hash</td><td>grava (UNCHANGED)</td><td>não grava (UNCHANGED)</td></tr>
 * </table>
 */
public final class SyncPlanner {

    private SyncPlanner() {
    }

    public record Decision(ExerciseDocument document, SyncOutcome outcome, boolean write) {
    }

    public static List<Decision> plan(ImportMode mode, List<? extends ExerciseDocument> documents,
            Map<String, RemoteState> remoteStates) {
        Objects.requireNonNull(mode, "mode");
        return documents.stream().map(document -> decide(mode, document,
                remoteStates.getOrDefault(document.id(), RemoteState.MISSING))).toList();
    }

    static Decision decide(ImportMode mode, ExerciseDocument document, RemoteState remote) {
        if (!remote.exists()) {
            return new Decision(document, SyncOutcome.CREATED, true);
        }
        if (!document.contentHash().equals(remote.contentHash())) {
            return new Decision(document, SyncOutcome.UPDATED, true);
        }
        return new Decision(document, SyncOutcome.UNCHANGED, mode == ImportMode.FULL);
    }
}
