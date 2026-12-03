package br.com.academia.exercisecatalog.report;

import br.com.academia.exercisecatalog.config.JsonMappers;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.time.OffsetDateTime;
import java.time.format.DateTimeFormatter;
import tools.jackson.databind.json.JsonMapper;

/** Grava cada relatório em um arquivo próprio: {@code firestore-import-<data-hora>-exec<id>-<modo>.json}. */
public class ImportReportWriter {

    private static final DateTimeFormatter FILE_TIMESTAMP = DateTimeFormatter.ofPattern("yyyyMMdd-HHmmss-SSS");

    private final Path directory;
    private final JsonMapper mapper = JsonMappers.report();

    public ImportReportWriter(Path directory) {
        this.directory = directory;
    }

    public Path write(ImportReport report, OffsetDateTime finishedAt) throws IOException {
        Files.createDirectories(directory);
        String name = "firestore-import-%s-exec%d-%s.json".formatted(
                FILE_TIMESTAMP.format(finishedAt), report.executionId(), report.mode());
        Path target = directory.resolve(name);
        Path temp = directory.resolve(name + ".tmp");
        mapper.writeValue(temp.toFile(), report);
        return Files.move(temp, target, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
    }
}
