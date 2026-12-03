package br.com.academia.exercisecatalog.batch;

import br.com.academia.exercisecatalog.domain.ContentHasher;
import br.com.academia.exercisecatalog.domain.ExerciseDocument;
import br.com.academia.exercisecatalog.domain.ExerciseValidator;
import br.com.academia.exercisecatalog.domain.ImportMode;
import br.com.academia.exercisecatalog.report.ImportError.Stage;
import br.com.academia.exercisecatalog.report.ImportStatistics;
import br.com.academia.exercisecatalog.sync.CatalogStoreException;
import br.com.academia.exercisecatalog.sync.ExerciseCatalogStore;
import br.com.academia.exercisecatalog.sync.RemoteState;
import br.com.academia.exercisecatalog.sync.SyncPlanner;
import br.com.academia.exercisecatalog.sync.SyncPlanner.Decision;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.batch.core.scope.context.ChunkContext;
import org.springframework.batch.core.step.StepContribution;
import org.springframework.batch.core.step.tasklet.Tasklet;
import org.springframework.batch.infrastructure.repeat.RepeatStatus;
import tools.jackson.databind.json.JsonMapper;

/**
 * Importa os catálogos auxiliares para as coleções {@code bodyParts}, {@code equipment} e
 * {@code muscles}: um arquivo {@code <coleção>.json} por coleção, com uma lista de
 * {@code {id, name, active}}.
 *
 * <p>Mesmas regras dos exercícios: ID do documento = {@code id}, {@code active: true} quando ausente,
 * hash em {@code _metadata.contentHash}, FULL regrava tudo e INCREMENTAL grava só o que mudou.
 * Nenhum documento é excluído. Falhas são registradas no relatório e não interrompem as demais
 * coleções.
 */
public class TaxonomyImportTasklet implements Tasklet {

    public static final List<String> COLLECTIONS = List.of("bodyParts", "equipment", "muscles");

    private static final Logger log = LoggerFactory.getLogger(TaxonomyImportTasklet.class);

    private final Path sourceDirectory;
    private final int chunkSize;
    private final Function<String, ExerciseCatalogStore> stores;
    private final ImportStatistics statistics;
    private final JsonMapper mapper;
    private final ContentHasher hasher;

    public TaxonomyImportTasklet(Path sourceDirectory, int chunkSize, Function<String, ExerciseCatalogStore> stores,
            ImportStatistics statistics, JsonMapper mapper, ContentHasher hasher) {
        this.sourceDirectory = sourceDirectory;
        this.chunkSize = chunkSize;
        this.stores = stores;
        this.statistics = statistics;
        this.mapper = mapper;
        this.hasher = hasher;
    }

    @Override
    public RepeatStatus execute(StepContribution contribution, ChunkContext chunkContext) {
        if (sourceDirectory == null) {
            log.warn("app.taxonomy-import.source-directory não configurado: catálogos auxiliares não importados");
            return RepeatStatus.FINISHED;
        }
        if (!Files.isDirectory(sourceDirectory)) {
            throw new IllegalStateException("Pasta dos catálogos auxiliares não encontrada: "
                    + sourceDirectory.toAbsolutePath().normalize());
        }
        statistics.taxonomyStarted(sourceDirectory.toAbsolutePath().normalize().toString());
        for (String collection : COLLECTIONS) {
            importCollection(collection);
        }
        return RepeatStatus.FINISHED;
    }

    private void importCollection(String collection) {
        String fileName = collection + ".json";
        List<ExerciseDocument> documents = read(collection, fileName);
        if (documents.isEmpty()) {
            return;
        }
        ExerciseCatalogStore store = stores.apply(collection);
        ImportMode mode = statistics.mode();
        int written = 0;
        for (int start = 0; start < documents.size(); start += chunkSize) {
            List<ExerciseDocument> slice = documents.subList(start, Math.min(start + chunkSize, documents.size()));
            Map<String, RemoteState> states;
            try {
                states = store.findStates(slice.stream().map(ExerciseDocument::id).toList());
            } catch (CatalogStoreException e) {
                failAll(collection, slice, "Falha ao consultar o Firestore: " + e.getMessage());
                continue;
            }
            List<Decision> decisions = SyncPlanner.plan(mode, slice, states);
            List<ExerciseDocument> toWrite = decisions.stream().filter(Decision::write).map(Decision::document).toList();
            try {
                store.saveAll(toWrite);
            } catch (CatalogStoreException e) {
                failAll(collection, toWrite, "Falha ao gravar no Firestore: " + e.getMessage());
                decisions.stream().filter(d -> !d.write())
                        .forEach(d -> statistics.taxonomySynced(collection, d.outcome(), false));
                continue;
            }
            decisions.forEach(d -> statistics.taxonomySynced(collection, d.outcome(), d.write()));
            written += toWrite.size();
        }
        log.info("Catálogo {}: {} item(ns), {} gravado(s) ({})", collection, documents.size(), written, mode);
    }

    /** Lê e valida o arquivo da coleção; itens inválidos são registrados como falha e descartados. */
    private List<ExerciseDocument> read(String collection, String fileName) {
        Path file = sourceDirectory.resolve(fileName);
        Object content;
        try {
            content = mapper.readValue(Files.readAllBytes(file), Object.class);
        } catch (Exception e) {
            statistics.taxonomyRead(collection, 0);
            statistics.taxonomyFailed(collection, fileName, null, Stage.VALIDATION,
                    Files.exists(file) ? "JSON inválido: " + e.getMessage() : "arquivo não encontrado");
            return List.of();
        }
        if (!(content instanceof List<?> items)) {
            statistics.taxonomyRead(collection, 0);
            statistics.taxonomyFailed(collection, fileName, null, Stage.VALIDATION, "o arquivo deve conter uma lista");
            return List.of();
        }
        statistics.taxonomyRead(collection, items.size());

        List<ExerciseDocument> documents = new ArrayList<>();
        Set<String> ids = new HashSet<>();
        for (int i = 0; i < items.size(); i++) {
            Object item = items.get(i);
            String id = item instanceof Map<?, ?> map && map.get("id") instanceof String text ? text : null;
            String error = validate(item, id, ids);
            if (error != null) {
                statistics.taxonomyFailed(collection, fileName, id, Stage.VALIDATION, "item " + i + ": " + error);
                continue;
            }
            Map<String, Object> data = new LinkedHashMap<>();
            ((Map<?, ?>) item).forEach((key, value) -> data.put(String.valueOf(key), value));
            data.putIfAbsent("active", Boolean.TRUE);
            documents.add(new ExerciseDocument(id, fileName, data, hasher.hash(data)));
        }
        return documents;
    }

    private static String validate(Object item, String id, Set<String> ids) {
        if (!(item instanceof Map<?, ?> map)) {
            return "deve ser um objeto {id, name, active}";
        }
        if (id == null || !ExerciseValidator.ENUM_VALUE.matcher(id).matches()) {
            return "id obrigatório no formato de enum (^[A-Z][A-Z0-9_]*$): " + map.get("id");
        }
        if (!(map.get("name") instanceof String name) || name.isBlank()) {
            return "name obrigatório";
        }
        if (map.containsKey("active") && !(map.get("active") instanceof Boolean)) {
            return "active deve ser booleano";
        }
        if (map.containsKey(ExerciseDocument.METADATA_FIELD)) {
            return ExerciseDocument.METADATA_FIELD + " é reservado ao importador";
        }
        if (!ids.add(id)) {
            return "id duplicado: " + id;
        }
        return null;
    }

    private void failAll(String collection, List<ExerciseDocument> documents, String reason) {
        log.error("Catálogo {}: {} ({} item(ns) marcados como falha)", collection, reason, documents.size());
        documents.forEach(d -> statistics.taxonomyFailed(collection, d.fileName(), d.id(), Stage.PERSISTENCE, reason));
    }
}
