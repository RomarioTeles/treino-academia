package br.com.academia.exercisecatalog.domain;

import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * Valida a estrutura de um exercício (Requisito 2) sobre o mapa bruto do JSON, para verificar também
 * os tipos exatos (ex.: {@code translated} precisa ser booleano, não o texto "true").
 *
 * <p>Nunca altera valores: apenas reporta violações.
 */
public class ExerciseValidator {

    /** Formato dos identificadores categóricos (enums Java). */
    public static final Pattern ENUM_VALUE = Pattern.compile("^[A-Z][A-Z0-9_]*$");

    private static final Pattern RESERVED_DOCUMENT_ID = Pattern.compile("^__.*__$");
    private static final int MAX_DOCUMENT_ID_BYTES = 1500;

    /**
     * @param fileName nome do arquivo de origem (o {@code id} deve corresponder a ele)
     * @param raw conteúdo do JSON
     * @return violações encontradas; vazia quando o exercício é válido
     */
    public List<String> validate(String fileName, Map<String, Object> raw) {
        List<String> errors = new ArrayList<>();
        if (raw == null) {
            errors.add("conteúdo vazio ou não é um objeto JSON");
            return errors;
        }

        validateId(fileName, raw.get("id"), errors);
        requireText(raw, "name", errors);
        if (raw.containsKey("originalName") && !(raw.get("originalName") instanceof String)) {
            errors.add("originalName deve ser texto");
        }
        validateGifUrl(raw.get("gifUrl"), errors);
        validateMuscles(raw.get("muscles"), errors);
        validateEnumList(raw.get("bodyParts"), "bodyParts", true, errors);
        validateEnumList(raw.get("equipment"), "equipment", true, errors);
        validateInstructions(raw.get("instructions"), errors);
        validateTranslations(raw.get("translations"), errors);
        if (raw.containsKey("active") && !(raw.get("active") instanceof Boolean)) {
            errors.add("active deve ser booleano");
        }
        if (raw.containsKey(ExerciseDocument.METADATA_FIELD)) {
            errors.add(ExerciseDocument.METADATA_FIELD + " é reservado ao importador e não pode existir no arquivo");
        }
        return errors;
    }

    private static void validateId(String fileName, Object value, List<String> errors) {
        if (!(value instanceof String id) || id.isBlank()) {
            errors.add("id obrigatório");
            return;
        }
        if (id.contains("/") || id.equals(".") || id.equals("..") || RESERVED_DOCUMENT_ID.matcher(id).matches()
                || id.getBytes(StandardCharsets.UTF_8).length > MAX_DOCUMENT_ID_BYTES) {
            errors.add("id inválido para documento do Firestore: \"" + id + "\"");
        }
        String expected = baseName(fileName);
        if (!id.equals(expected)) {
            errors.add("id \"" + id + "\" não corresponde ao nome do arquivo \"" + fileName + "\"");
        }
    }

    private static void requireText(Map<String, Object> raw, String field, List<String> errors) {
        if (!(raw.get(field) instanceof String text) || text.isBlank()) {
            errors.add(field + " obrigatório");
        }
    }

    private static void validateGifUrl(Object value, List<String> errors) {
        if (!(value instanceof String url) || url.isBlank()) {
            errors.add("gifUrl obrigatório");
            return;
        }
        try {
            URI uri = new URI(url);
            String scheme = uri.getScheme();
            if (!uri.isAbsolute() || uri.getHost() == null
                    || !("http".equalsIgnoreCase(scheme) || "https".equalsIgnoreCase(scheme))) {
                errors.add("gifUrl deve ser uma URL http(s) absoluta: \"" + url + "\"");
            }
        } catch (Exception e) {
            errors.add("gifUrl inválida: \"" + url + "\"");
        }
    }

    private static void validateMuscles(Object value, List<String> errors) {
        if (!(value instanceof Map<?, ?> muscles)) {
            errors.add("muscles obrigatório (objeto com primary e secondary)");
            return;
        }
        validateEnumList(muscles.get("primary"), "muscles.primary", true, errors);
        validateEnumList(muscles.get("secondary"), "muscles.secondary", false, errors);
    }

    private static void validateEnumList(Object value, String field, boolean required, List<String> errors) {
        if (!(value instanceof List<?> list)) {
            errors.add(field + " obrigatório (lista)");
            return;
        }
        if (required && list.isEmpty()) {
            errors.add(field + " não pode ser vazio");
        }
        for (Object item : list) {
            if (!(item instanceof String text) || !ENUM_VALUE.matcher(text).matches()) {
                errors.add(field + " contém valor fora do formato de enum (^[A-Z][A-Z0-9_]*$): " + item);
            }
        }
    }

    private static void validateInstructions(Object value, List<String> errors) {
        if (!(value instanceof List<?> list) || list.isEmpty()) {
            errors.add("instructions obrigatório (lista não vazia)");
            return;
        }
        for (int i = 0; i < list.size(); i++) {
            if (!(list.get(i) instanceof String text) || text.isBlank()) {
                errors.add("instructions[" + i + "] vazia ou não é texto");
            }
        }
    }

    private static void validateTranslations(Object value, List<String> errors) {
        if (!(value instanceof Map<?, ?> translations)) {
            errors.add("translations obrigatório (objeto)");
            return;
        }
        if (!(translations.get("language") instanceof String language) || language.isBlank()) {
            errors.add("translations.language obrigatório");
        }
        if (!(translations.get("translated") instanceof Boolean)) {
            errors.add("translations.translated deve ser booleano");
        }
        if (!(translations.get("pending") instanceof List<?> pending)
                || pending.stream().anyMatch(item -> !(item instanceof String))) {
            errors.add("translations.pending deve ser uma lista de textos");
        }
    }

    private static String baseName(String fileName) {
        int dot = fileName.lastIndexOf('.');
        return dot > 0 ? fileName.substring(0, dot) : fileName;
    }
}
