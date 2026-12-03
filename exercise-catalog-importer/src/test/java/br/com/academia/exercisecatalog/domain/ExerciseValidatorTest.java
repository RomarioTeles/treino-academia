package br.com.academia.exercisecatalog.domain;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.academia.exercisecatalog.TestExercises;
import java.util.List;
import java.util.Map;
import java.util.function.Consumer;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

class ExerciseValidatorTest {

    private final ExerciseValidator validator = new ExerciseValidator();

    private List<String> validateWith(Consumer<Map<String, Object>> change) {
        Map<String, Object> exercise = TestExercises.valid("0br45wL");
        change.accept(exercise);
        return validator.validate("0br45wL.json", exercise);
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> nested(Map<String, Object> exercise, String field) {
        return (Map<String, Object>) exercise.get(field);
    }

    @Test
    void validExercisePasses() {
        assertThat(validateWith(e -> { })).isEmpty();
    }

    @Test
    void secondaryMusclesMayBeEmpty() {
        assertThat(validateWith(e -> nested(e, "muscles").put("secondary", List.of()))).isEmpty();
    }

    @Test
    void activeBooleanIsAccepted() {
        assertThat(validateWith(e -> e.put("active", false))).isEmpty();
    }

    @Test
    void idIsRequired() {
        assertThat(validateWith(e -> e.remove("id"))).anyMatch(m -> m.contains("id obrigatório"));
        assertThat(validateWith(e -> e.put("id", "  "))).anyMatch(m -> m.contains("id obrigatório"));
    }

    @Test
    void idMustMatchFileName() {
        assertThat(validateWith(e -> e.put("id", "OUTRO")))
                .anyMatch(m -> m.contains("não corresponde ao nome do arquivo"));
    }

    @ParameterizedTest
    @ValueSource(strings = {"a/b", ".", "..", "__reservado__"})
    void idMustBeAValidFirestoreDocumentId(String id) {
        assertThat(validator.validate(id + ".json", withId(id)))
                .anyMatch(m -> m.contains("id inválido para documento do Firestore"));
    }

    private static Map<String, Object> withId(String id) {
        Map<String, Object> exercise = TestExercises.valid("x");
        exercise.put("id", id);
        return exercise;
    }

    @Test
    void nameIsRequired() {
        assertThat(validateWith(e -> e.put("name", ""))).contains("name obrigatório");
        assertThat(validateWith(e -> e.remove("name"))).contains("name obrigatório");
    }

    @ParameterizedTest
    @ValueSource(strings = {"", "static.exercisedb.dev/x.gif", "ftp://host/x.gif", "https://", "não é url"})
    void gifUrlMustBeAbsoluteHttpUrl(String url) {
        assertThat(validateWith(e -> e.put("gifUrl", url))).anyMatch(m -> m.startsWith("gifUrl"));
    }

    @Test
    void musclesStructureIsValidated() {
        assertThat(validateWith(e -> e.remove("muscles"))).anyMatch(m -> m.startsWith("muscles obrigatório"));
        assertThat(validateWith(e -> nested(e, "muscles").put("primary", List.of())))
                .contains("muscles.primary não pode ser vazio");
        assertThat(validateWith(e -> nested(e, "muscles").remove("secondary")))
                .contains("muscles.secondary obrigatório (lista)");
    }

    @Test
    void bodyPartsEquipmentAndInstructionsAreRequired() {
        assertThat(validateWith(e -> e.put("bodyParts", List.of()))).contains("bodyParts não pode ser vazio");
        assertThat(validateWith(e -> e.remove("equipment"))).contains("equipment obrigatório (lista)");
        assertThat(validateWith(e -> e.put("instructions", List.of())))
                .contains("instructions obrigatório (lista não vazia)");
        assertThat(validateWith(e -> e.put("instructions", List.of("ok", " "))))
                .contains("instructions[1] vazia ou não é texto");
    }

    @ParameterizedTest
    @ValueSource(strings = {"Glúteos", "gluteos", "PESO CORPORAL", "1ABC", "PESO-CORPORAL"})
    void categoricalValuesMustFollowEnumFormat(String value) {
        assertThat(validateWith(e -> e.put("equipment", List.of(value))))
                .anyMatch(m -> m.startsWith("equipment contém valor fora do formato de enum"));
        assertThat(validateWith(e -> nested(e, "muscles").put("secondary", List.of(value))))
                .anyMatch(m -> m.startsWith("muscles.secondary contém valor fora do formato de enum"));
    }

    @Test
    void translationsStructureIsValidated() {
        assertThat(validateWith(e -> e.remove("translations"))).contains("translations obrigatório (objeto)");
        assertThat(validateWith(e -> nested(e, "translations").put("language", "")))
                .contains("translations.language obrigatório");
        assertThat(validateWith(e -> nested(e, "translations").put("translated", "true")))
                .contains("translations.translated deve ser booleano");
        assertThat(validateWith(e -> nested(e, "translations").put("pending", "name")))
                .contains("translations.pending deve ser uma lista de textos");
    }

    @Test
    void activeMustBeBooleanAndMetadataIsReserved() {
        assertThat(validateWith(e -> e.put("active", "sim"))).contains("active deve ser booleano");
        assertThat(validateWith(e -> e.put("_metadata", Map.of("contentHash", "x"))))
                .anyMatch(m -> m.startsWith("_metadata é reservado"));
    }

    @Test
    void reportsAllViolationsAtOnce() {
        assertThat(validator.validate("x.json", Map.of())).hasSizeGreaterThanOrEqualTo(7);
        assertThat(validator.validate("x.json", null)).containsExactly("conteúdo vazio ou não é um objeto JSON");
    }
}
