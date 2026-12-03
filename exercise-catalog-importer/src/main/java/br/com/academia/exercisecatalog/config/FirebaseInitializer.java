package br.com.academia.exercisecatalog.config;

import com.google.auth.oauth2.AccessToken;
import com.google.auth.oauth2.GoogleCredentials;
import com.google.auth.oauth2.ServiceAccountCredentials;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

/**
 * Resolve credenciais e Project ID e inicializa o {@link FirebaseApp}.
 *
 * <p>Ordem de credenciais:
 * <ol>
 *   <li>{@code FIRESTORE_EMULATOR_HOST} definido → credencial fictícia (o emulador não valida);</li>
 *   <li>{@code firebase.credentials-path} preenchido → arquivo da Service Account;</li>
 *   <li>caso contrário → Application Default Credentials (gcloud, metadata server do Google Cloud).</li>
 * </ol>
 */
public final class FirebaseInitializer {

    public static final String EMULATOR_HOST_ENV = "FIRESTORE_EMULATOR_HOST";

    private static final Logger log = LoggerFactory.getLogger(FirebaseInitializer.class);

    private FirebaseInitializer() {
    }

    public static FirebaseApp initialize(FirebaseProperties properties, Map<String, String> environment) {
        String emulatorHost = environment.get(EMULATOR_HOST_ENV);
        boolean emulator = emulatorHost != null && !emulatorHost.isBlank();
        GoogleCredentials credentials = resolveCredentials(properties, emulator);
        String projectId = resolveProjectId(properties, credentials);

        FirebaseOptions options = FirebaseOptions.builder()
                .setCredentials(credentials)
                .setProjectId(projectId)
                .build();
        // Nome único: permite vários contextos Spring na mesma JVM (testes) sem conflito.
        FirebaseApp app = FirebaseApp.initializeApp(options, "exercise-catalog-importer-" + UUID.randomUUID());
        if (emulator) {
            log.info("Firebase inicializado para o EMULADOR {} (projeto {})", emulatorHost, projectId);
        } else {
            log.info("Firebase inicializado para o projeto {}", projectId);
        }
        return app;
    }

    static GoogleCredentials resolveCredentials(FirebaseProperties properties, boolean emulator) {
        if (emulator) {
            return GoogleCredentials.create(new AccessToken("owner", null));
        }
        if (properties.hasCredentialsPath()) {
            Path file = Path.of(properties.credentialsPath().trim());
            if (!Files.isRegularFile(file) || !Files.isReadable(file)) {
                throw new FirebaseInitializationException(
                        "Arquivo de credenciais não encontrado ou sem permissão de leitura: " + file.toAbsolutePath()
                                + " (verifique GOOGLE_APPLICATION_CREDENTIALS / firebase.credentials-path)");
            }
            try (InputStream in = Files.newInputStream(file)) {
                return GoogleCredentials.fromStream(in);
            } catch (IOException | RuntimeException e) {
                // A mensagem original pode citar o conteúdo; registramos apenas o tipo do erro.
                throw new FirebaseInitializationException(
                        "Arquivo de credenciais inválido: " + file.toAbsolutePath() + " (" + e.getClass().getSimpleName()
                                + "). Use o JSON de uma Service Account.", e);
            }
        }
        try {
            return GoogleCredentials.getApplicationDefault();
        } catch (IOException e) {
            throw new FirebaseInitializationException(
                    "Nenhuma credencial encontrada. Defina GOOGLE_APPLICATION_CREDENTIALS com o caminho da Service Account "
                            + "ou configure Application Default Credentials (gcloud auth application-default login).", e);
        }
    }

    static String resolveProjectId(FirebaseProperties properties, GoogleCredentials credentials) {
        if (properties.hasProjectId()) {
            return properties.projectId().trim();
        }
        if (credentials instanceof ServiceAccountCredentials serviceAccount
                && serviceAccount.getProjectId() != null && !serviceAccount.getProjectId().isBlank()) {
            return serviceAccount.getProjectId();
        }
        throw new FirebaseInitializationException(
                "Project ID não configurado. Defina FIREBASE_PROJECT_ID (firebase.project-id).");
    }
}
