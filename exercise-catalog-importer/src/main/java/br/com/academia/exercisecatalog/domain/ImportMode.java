package br.com.academia.exercisecatalog.domain;

/** Estratégia de sincronização com o Firestore. */
public enum ImportMode {
    /** Grava todos os exercícios válidos (cria e substitui), reconstruindo o catálogo a partir dos JSONs. */
    FULL,
    /** Grava somente exercícios novos ou cujo hash de conteúdo mudou. */
    INCREMENTAL
}
