package br.com.academia.exercisecatalog.it;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;

/**
 * Utilitários para o Firestore Emulator (Firebase Emulator Suite). Só usado quando
 * {@code FIRESTORE_EMULATOR_HOST} está definido (por exemplo, via {@code firebase emulators:exec}).
 */
final class EmulatorSupport {

    /** Projetos com prefixo "demo-" só existem no emulador: nenhum recurso real é acessado. */
    static final String PROJECT_ID = "demo-exercise-catalog";

    private static final HttpClient HTTP = HttpClient.newHttpClient();

    private EmulatorSupport() {
    }

    static String host() {
        return System.getenv("FIRESTORE_EMULATOR_HOST");
    }

    static String documentsUrl(String path) {
        return "http://" + host() + "/v1/projects/" + PROJECT_ID + "/databases/(default)/documents/" + path;
    }

    /** Apaga todos os documentos do emulador (endpoint exclusivo do emulador). */
    static void clearData() throws Exception {
        HttpRequest request = HttpRequest.newBuilder(URI.create(
                        "http://" + host() + "/emulator/v1/projects/" + PROJECT_ID + "/databases/(default)/documents"))
                .DELETE().build();
        HttpResponse<String> response = HTTP.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) {
            throw new IllegalStateException("Falha ao limpar o emulador: " + response.statusCode() + " " + response.body());
        }
    }

    static HttpResponse<String> send(HttpRequest request) throws Exception {
        return HTTP.send(request, HttpResponse.BodyHandlers.ofString());
    }

    /**
     * Token de ID de teste (não assinado), aceito somente pelo emulador, equivalente a um usuário
     * autenticado no Firebase Auth.
     */
    static String fakeIdToken(String uid) {
        long now = Instant.now().getEpochSecond();
        String header = "{\"alg\":\"none\",\"typ\":\"JWT\"}";
        String payload = ("{\"iss\":\"https://securetoken.google.com/%1$s\",\"aud\":\"%1$s\",\"auth_time\":%2$d,"
                + "\"iat\":%2$d,\"exp\":%3$d,\"sub\":\"%4$s\",\"user_id\":\"%4$s\","
                + "\"firebase\":{\"sign_in_provider\":\"password\",\"identities\":{}}}")
                .formatted(PROJECT_ID, now, now + 3600, uid);
        Base64.Encoder encoder = Base64.getUrlEncoder().withoutPadding();
        return encoder.encodeToString(header.getBytes(StandardCharsets.UTF_8)) + "."
                + encoder.encodeToString(payload.getBytes(StandardCharsets.UTF_8)) + ".";
    }
}
