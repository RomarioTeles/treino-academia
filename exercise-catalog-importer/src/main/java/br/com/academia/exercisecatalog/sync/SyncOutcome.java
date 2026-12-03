package br.com.academia.exercisecatalog.sync;

/** Classificação de um exercício em relação ao documento existente. */
public enum SyncOutcome {
    /** Documento não existia. */
    CREATED,
    /** Documento existia com hash diferente (ou sem hash). */
    UPDATED,
    /** Documento existia com o mesmo hash. */
    UNCHANGED
}
