package br.com.academia.exercisecatalog.batch;

import br.com.academia.exercisecatalog.config.ImportProperties;
import br.com.academia.exercisecatalog.config.JsonMappers;
import br.com.academia.exercisecatalog.config.TaxonomyProperties;
import br.com.academia.exercisecatalog.domain.ContentHasher;
import br.com.academia.exercisecatalog.domain.ExerciseDocument;
import br.com.academia.exercisecatalog.domain.ExerciseSource;
import br.com.academia.exercisecatalog.domain.ExerciseValidator;
import br.com.academia.exercisecatalog.infrastructure.firestore.FirestoreExerciseRepository;
import br.com.academia.exercisecatalog.report.ImportReportWriter;
import br.com.academia.exercisecatalog.report.ImportStatistics;
import br.com.academia.exercisecatalog.sync.ExerciseCatalogStore;
import com.google.cloud.firestore.Firestore;
import java.util.function.Function;
import org.springframework.batch.core.job.Job;
import org.springframework.batch.core.job.builder.JobBuilder;
import org.springframework.batch.core.repository.JobRepository;
import org.springframework.batch.core.step.Step;
import org.springframework.batch.core.step.builder.StepBuilder;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Job {@value #JOB_NAME}: Step chunk-oriented dos exercícios (reader → processor → writer), seguido
 * do Step dos catálogos auxiliares ({@value #TAXONOMY_STEP_NAME}).
 */
@Configuration(proxyBeanMethods = false)
public class ExerciseImportJobConfig {

    public static final String JOB_NAME = "exerciseImportJob";
    public static final String STEP_NAME = "exerciseImportStep";
    public static final String TAXONOMY_STEP_NAME = "taxonomyImportStep";

    /**
     * Sem {@code JobParametersIncrementer}: no Spring Batch 6 um incrementer faz o framework ignorar os
     * parâmetros informados (ex.: {@code mode=INCREMENTAL}). Com o repositório em memória, cada JVM
     * começa sem histórico, então não há conflito de instâncias entre execuções.
     */
    @Bean
    public Job exerciseImportJob(JobRepository jobRepository, Step exerciseImportStep, Step taxonomyImportStep,
            ImportJobListener listener) {
        return new JobBuilder(JOB_NAME, jobRepository)
                .listener(listener)
                .start(exerciseImportStep)
                .next(taxonomyImportStep)
                .build();
    }

    /** Catálogos auxiliares (bodyParts, equipment, muscles); ignorado se a pasta não estiver configurada. */
    @Bean
    public Step taxonomyImportStep(JobRepository jobRepository, ImportProperties properties,
            TaxonomyProperties taxonomyProperties, ObjectProvider<Firestore> firestore, ImportStatistics statistics) {
        Function<String, ExerciseCatalogStore> stores = collection -> new FirestoreExerciseRepository(
                firestore::getObject, collection, properties.maxRetries(), properties.retryBackoff());
        TaxonomyImportTasklet tasklet = new TaxonomyImportTasklet(taxonomyProperties.sourceDirectory(),
                properties.chunkSize(), stores, statistics, JsonMappers.reader(), new ContentHasher());
        return new StepBuilder(TAXONOMY_STEP_NAME, jobRepository)
                .tasklet(tasklet)
                .build();
    }

    @Bean
    public Step exerciseImportStep(JobRepository jobRepository, ImportProperties properties, ExerciseItemReader reader,
            ExerciseItemProcessor processor, ExerciseItemWriter writer) {
        return new StepBuilder(STEP_NAME, jobRepository)
                .<ExerciseSource, ExerciseDocument>chunk(properties.chunkSize())
                .reader(reader)
                .processor(processor)
                .writer(writer)
                .build();
    }

    @Bean
    public ImportStatistics importStatistics() {
        return new ImportStatistics();
    }

    @Bean
    public ExerciseItemReader exerciseItemReader(ImportProperties properties, ImportStatistics statistics) {
        return new ExerciseItemReader(properties.sourceDirectory(), JsonMappers.reader(), statistics);
    }

    @Bean
    public ExerciseItemProcessor exerciseItemProcessor(ImportStatistics statistics) {
        return new ExerciseItemProcessor(new ExerciseValidator(), new ContentHasher(), statistics);
    }

    @Bean
    public ExerciseItemWriter exerciseItemWriter(ExerciseCatalogStore store, ImportStatistics statistics) {
        return new ExerciseItemWriter(store, statistics);
    }

    /** O Firestore só é criado no primeiro acesso (ObjectProvider + bean @Lazy). */
    @Bean
    public ExerciseCatalogStore exerciseCatalogStore(ObjectProvider<Firestore> firestore, ImportProperties properties) {
        return new FirestoreExerciseRepository(firestore::getObject, properties.collection(), properties.maxRetries(),
                properties.retryBackoff());
    }

    @Bean
    public ImportExitCodeGenerator importExitCodeGenerator() {
        return new ImportExitCodeGenerator();
    }

    @Bean
    public ImportJobListener importJobListener(ImportProperties properties, ImportStatistics statistics,
            ImportExitCodeGenerator exitCodeGenerator) {
        return new ImportJobListener(properties, statistics, new ImportReportWriter(properties.reportDirectory()),
                exitCodeGenerator);
    }
}
