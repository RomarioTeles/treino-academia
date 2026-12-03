package br.com.academia.exercisecatalog.config;

import java.nio.file.Path;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Catálogos auxiliares ({@code app.taxonomy-import.*}): bodyParts, equipment e muscles.
 *
 * @param sourceDirectory pasta com {@code bodyParts.json}, {@code equipment.json} e {@code muscles.json}
 *        (gerados por {@code npm run taxonomy} no projeto setup). Quando não informada, a etapa de
 *        catálogos auxiliares é ignorada.
 */
@ConfigurationProperties("app.taxonomy-import")
public record TaxonomyProperties(Path sourceDirectory) {
}
