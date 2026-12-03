package br.com.academia.exercisecatalog.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Configurações do Firebase ({@code firebase.*}).
 *
 * @param projectId ID do projeto Firebase/Google Cloud ({@code FIREBASE_PROJECT_ID}). Se vazio, usa o
 *     projeto da Service Account, quando disponível.
 * @param credentialsPath caminho do JSON da Service Account ({@code GOOGLE_APPLICATION_CREDENTIALS}).
 *     Se vazio, usa Application Default Credentials.
 */
@ConfigurationProperties("firebase")
public record FirebaseProperties(String projectId, String credentialsPath) {

    public boolean hasProjectId() {
        return projectId != null && !projectId.isBlank();
    }

    public boolean hasCredentialsPath() {
        return credentialsPath != null && !credentialsPath.isBlank();
    }
}
