package br.com.academia.exercisecatalog.domain;

import static org.assertj.core.api.Assertions.assertThat;

import br.com.academia.exercisecatalog.TestExercises;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class ContentHasherTest {

    private final ContentHasher hasher = new ContentHasher();

    @Test
    void producesSha256Hex() {
        assertThat(hasher.hash(TestExercises.valid("a"))).matches("^[0-9a-f]{64}$");
    }

    @Test
    void isDeterministic() {
        assertThat(hasher.hash(TestExercises.valid("a"))).isEqualTo(hasher.hash(TestExercises.valid("a")));
    }

    @Test
    void ignoresKeyOrderAtAllLevels() {
        Map<String, Object> original = TestExercises.valid("a");
        Map<String, Object> reordered = new LinkedHashMap<>();
        List<String> keys = new ArrayList<>(original.keySet());
        java.util.Collections.reverse(keys);
        for (String key : keys) {
            Object value = original.get(key);
            if (value instanceof Map<?, ?> nested) {
                Map<Object, Object> reversedNested = new LinkedHashMap<>();
                List<Object> nestedKeys = new ArrayList<>(nested.keySet());
                java.util.Collections.reverse(nestedKeys);
                nestedKeys.forEach(k -> reversedNested.put(k, nested.get(k)));
                value = reversedNested;
            }
            reordered.put(key, value);
        }
        assertThat(hasher.hash(reordered)).isEqualTo(hasher.hash(original));
    }

    @Test
    void changesWhenAnyValueChanges() {
        String base = hasher.hash(TestExercises.valid("a"));

        Map<String, Object> name = TestExercises.valid("a");
        name.put("name", "Outro nome");
        Map<String, Object> instructionOrder = TestExercises.valid("a");
        @SuppressWarnings("unchecked")
        List<String> instructions = (List<String>) instructionOrder.get("instructions");
        java.util.Collections.reverse(instructions);
        Map<String, Object> active = TestExercises.valid("a");
        active.put("active", false);

        assertThat(hasher.hash(name)).isNotEqualTo(base);
        assertThat(hasher.hash(instructionOrder)).as("a ordem das listas é semântica").isNotEqualTo(base);
        assertThat(hasher.hash(active)).isNotEqualTo(base);
    }

    @Test
    void excludesMetadata() {
        Map<String, Object> withMetadata = TestExercises.valid("a");
        withMetadata.put(ExerciseDocument.METADATA_FIELD, Map.of(ExerciseDocument.CONTENT_HASH_FIELD, "qualquer"));
        assertThat(hasher.hash(withMetadata)).isEqualTo(hasher.hash(TestExercises.valid("a")));
    }

    @Test
    void doesNotModifyInput() {
        Map<String, Object> exercise = TestExercises.valid("a");
        exercise.put(ExerciseDocument.METADATA_FIELD, Map.of());
        hasher.hash(exercise);
        assertThat(exercise).containsKey(ExerciseDocument.METADATA_FIELD);
    }
}
