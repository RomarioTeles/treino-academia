package br.com.academia.exercisecatalog;

import br.com.academia.exercisecatalog.config.JsonMappers;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import tools.jackson.databind.json.JsonMapper;

/** Fábrica de exercícios de teste no mesmo formato dos JSONs pt-BR reais. */
public final class TestExercises {

    private static final JsonMapper MAPPER = JsonMappers.report();

    private TestExercises() {
    }

    public static Map<String, Object> valid(String id) {
        Map<String, Object> muscles = new LinkedHashMap<>();
        muscles.put("primary", new ArrayList<>(List.of("GLUTEOS")));
        muscles.put("secondary", new ArrayList<>(List.of("QUADRICEPS", "POSTERIOR_DE_COXA")));

        Map<String, Object> translations = new LinkedHashMap<>();
        translations.put("language", "pt-BR");
        translations.put("translated", true);
        translations.put("pending", new ArrayList<>());
        translations.put("reviewed", true);
        translations.put("reviewVersion", 1);
        translations.put("needsManualReview", false);

        Map<String, Object> exercise = new LinkedHashMap<>();
        exercise.put("id", id);
        exercise.put("name", "Flexão de braço " + id);
        exercise.put("originalName", "push-up " + id);
        exercise.put("gifUrl", "https://static.exercisedb.dev/media/" + id + ".gif");
        exercise.put("muscles", muscles);
        exercise.put("bodyParts", new ArrayList<>(List.of("COXAS")));
        exercise.put("equipment", new ArrayList<>(List.of("PESO_CORPORAL")));
        exercise.put("instructions", new ArrayList<>(List.of(
                "Comece com as mãos além da largura dos ombros e os pés juntos.",
                "Flexione os cotovelos para descer o peito, mantendo o corpo alinhado.")));
        exercise.put("translations", translations);
        return exercise;
    }

    public static Path write(Path directory, String fileName, Object content) {
        try {
            Files.createDirectories(directory);
            Path file = directory.resolve(fileName);
            MAPPER.writeValue(file.toFile(), content);
            return file;
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    public static Path writeRaw(Path directory, String fileName, String content) {
        try {
            Files.createDirectories(directory);
            return Files.writeString(directory.resolve(fileName), content, StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    public static Path writeValid(Path directory, String id) {
        return write(directory, id + ".json", valid(id));
    }
}
