package br.com.academia.exercisecatalog;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

/**
 * Importador administrativo do catálogo de exercícios para o Cloud Firestore.
 *
 * <p>Aplicação de linha de comando, sem servidor web e sem API REST. O Job só é executado com
 * {@code --spring.batch.job.enabled=true}. O código de saída reflete o resultado da importação.
 */
@SpringBootApplication
@ConfigurationPropertiesScan
public class ExerciseCatalogImporterApplication {

    public static void main(String[] args) {
        System.exit(SpringApplication.exit(SpringApplication.run(ExerciseCatalogImporterApplication.class, args)));
    }
}
