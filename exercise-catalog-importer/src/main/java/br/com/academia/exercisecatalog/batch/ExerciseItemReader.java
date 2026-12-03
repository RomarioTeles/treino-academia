package br.com.academia.exercisecatalog.batch;

import br.com.academia.exercisecatalog.domain.Exercise;
import br.com.academia.exercisecatalog.domain.ExerciseSource;
import br.com.academia.exercisecatalog.report.ImportStatistics;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Stream;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.batch.infrastructure.item.ExecutionContext;
import org.springframework.batch.infrastructure.item.ItemStreamException;
import org.springframework.batch.infrastructure.item.ItemStreamReader;
import tools.jackson.core.JacksonException;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/**
 * Lê os arquivos {@code *.json} da pasta de origem, um por vez.
 *
 * <p>Em {@link #open} apenas os <b>caminhos</b> são listados (ordenados por nome); o conteúdo de cada
 * arquivo é lido somente em {@link #read()}. Arquivos ilegíveis viram itens com {@code readError} para
 * serem registrados como falha, sem interromper a importação.
 */
public class ExerciseItemReader implements ItemStreamReader<ExerciseSource> {

    private static final Logger log = LoggerFactory.getLogger(ExerciseItemReader.class);
    private static final TypeReference<LinkedHashMap<String, Object>> RAW_TYPE = new TypeReference<>() {
    };

    private final Path sourceDirectory;
    private final JsonMapper mapper;
    private final ImportStatistics statistics;
    private Iterator<Path> files = List.<Path>of().iterator();

    public ExerciseItemReader(Path sourceDirectory, JsonMapper mapper, ImportStatistics statistics) {
        this.sourceDirectory = sourceDirectory;
        this.mapper = mapper;
        this.statistics = statistics;
    }

    @Override
    public void open(ExecutionContext executionContext) {
        if (!Files.isDirectory(sourceDirectory)) {
            throw new ItemStreamException("Pasta de origem não encontrada: " + sourceDirectory.toAbsolutePath()
                    + " (configure app.exercise-import.source-directory)");
        }
        List<Path> json = new ArrayList<>();
        int ignored = 0;
        try (Stream<Path> entries = Files.list(sourceDirectory)) {
            for (Path entry : entries.sorted(Comparator.comparing(path -> path.getFileName().toString())).toList()) {
                if (Files.isRegularFile(entry) && isJson(entry)) {
                    json.add(entry);
                } else {
                    ignored++;
                }
            }
        } catch (IOException e) {
            throw new ItemStreamException("Não foi possível listar a pasta de origem: " + sourceDirectory.toAbsolutePath(), e);
        }
        statistics.sourceListed(json.size(), ignored);
        log.info("{} arquivo(s) JSON encontrado(s) em {} ({} ignorado(s))", json.size(),
                sourceDirectory.toAbsolutePath(), ignored);
        files = json.iterator();
    }

    @Override
    public ExerciseSource read() {
        if (!files.hasNext()) {
            return null;
        }
        Path file = files.next();
        statistics.itemRead();
        return parse(file);
    }

    @Override
    public void close() {
        files = List.<Path>of().iterator();
    }

    ExerciseSource parse(Path file) {
        String fileName = file.getFileName().toString();
        byte[] content;
        try {
            content = Files.readAllBytes(file);
        } catch (IOException e) {
            return ExerciseSource.unreadable(fileName, "Falha ao ler o arquivo: " + e.getMessage());
        }

        Map<String, Object> raw;
        try {
            raw = mapper.readValue(content, RAW_TYPE);
        } catch (JacksonException e) {
            return ExerciseSource.unreadable(fileName, "JSON inválido: " + e.getOriginalMessage());
        }
        if (raw == null) {
            return ExerciseSource.unreadable(fileName, "JSON inválido: o conteúdo deve ser um objeto");
        }

        try {
            Exercise exercise = mapper.convertValue(raw, Exercise.class);
            return new ExerciseSource(fileName, raw, exercise, null, null);
        } catch (JacksonException | IllegalArgumentException e) {
            String reason = e instanceof JacksonException jackson ? jackson.getOriginalMessage() : e.getMessage();
            return new ExerciseSource(fileName, raw, null, null, "Estrutura incompatível com o modelo: " + reason);
        }
    }

    private static boolean isJson(Path path) {
        return path.getFileName().toString().toLowerCase(Locale.ROOT).endsWith(".json");
    }
}
