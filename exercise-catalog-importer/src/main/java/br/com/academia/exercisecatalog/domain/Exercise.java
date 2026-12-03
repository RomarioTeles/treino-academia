package br.com.academia.exercisecatalog.domain;

import java.util.List;

/**
 * Exercício traduzido (modelo tipado usado na validação e na identificação).
 *
 * <p>Os valores categóricos são mantidos como texto, exatamente como no arquivo: não são convertidos
 * para enums Java nem normalizados pelo importador.
 */
public record Exercise(
        String id,
        String name,
        String originalName,
        String gifUrl,
        Muscles muscles,
        List<String> bodyParts,
        List<String> equipment,
        List<String> instructions,
        Translations translations,
        Boolean active) {

    public record Muscles(List<String> primary, List<String> secondary) {
    }

    /** Campos adicionais de {@code translations} são preservados no mapa bruto do documento. */
    public record Translations(String language, Boolean translated, List<String> pending) {
    }
}
