package br.com.academia.exercisecatalog.domain;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Exercício validado e pronto para gravação.
 *
 * @param id ID do documento (igual ao {@code id} do JSON)
 * @param fileName arquivo de origem (para o relatório)
 * @param data conteúdo do documento: JSON de origem + {@code active} (sem {@code _metadata})
 * @param contentHash SHA-256 de {@code data} serializado de forma canônica
 */
public record ExerciseDocument(String id, String fileName, Map<String, Object> data, String contentHash) {

    public static final String METADATA_FIELD = "_metadata";
    public static final String CONTENT_HASH_FIELD = "contentHash";

    public ExerciseDocument {
        data = Collections.unmodifiableMap(new LinkedHashMap<>(data));
    }

    /** Dados efetivamente gravados no Firestore: {@code data} + {@code _metadata.contentHash}. */
    public Map<String, Object> firestoreData() {
        Map<String, Object> document = new LinkedHashMap<>(data);
        document.put(METADATA_FIELD, Map.of(CONTENT_HASH_FIELD, contentHash));
        return document;
    }
}
