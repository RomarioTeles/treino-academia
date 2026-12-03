package br.com.academia.exercisecatalog.it;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;

/**
 * Verifica o {@code firestore.rules} carregado pelo emulador (firebase.json), simulando um cliente
 * (aplicativo) pela API REST do Firestore.
 *
 * <ul>
 *   <li>sem autenticação: leitura negada;</li>
 *   <li>autenticado: leitura permitida;</li>
 *   <li>autenticado sem {@code admins/{uid}}: criação, alteração e exclusão negadas;</li>
 *   <li>administrador ({@code admins/{uid}} existe): criação, alteração e exclusão permitidas;</li>
 *   <li>{@code admins}: nenhum cliente grava; cada usuário lê só o próprio documento.</li>
 * </ul>
 */
@EnabledIfEnvironmentVariable(named = "FIRESTORE_EMULATOR_HOST", matches = ".+")
class FirestoreSecurityRulesIT {

    private static final String DOC = "exercises/regra001";
    private static final String BODY = "{\"fields\":{\"name\":{\"stringValue\":\"x\"}}}";

    @BeforeEach
    void seed() throws Exception {
        EmulatorSupport.clearData();
        // "Bearer owner" = acesso administrativo do emulador (equivalente ao Admin SDK, ignora as regras).
        HttpResponse<String> created = EmulatorSupport.send(HttpRequest.newBuilder(URI.create(EmulatorSupport.documentsUrl(DOC)))
                .header("Authorization", "Bearer owner")
                .header("Content-Type", "application/json")
                .method("PATCH", HttpRequest.BodyPublishers.ofString(BODY))
                .build());
        assertThat(created.statusCode()).as(created.body()).isEqualTo(200);
    }

    private static HttpRequest.Builder request(String path, String token) {
        HttpRequest.Builder builder = HttpRequest.newBuilder(URI.create(EmulatorSupport.documentsUrl(path)));
        if (token != null) {
            builder.header("Authorization", "Bearer " + token);
        }
        return builder.header("Content-Type", "application/json");
    }

    @Test
    void unauthenticatedClientCannotRead() throws Exception {
        assertThat(EmulatorSupport.send(request(DOC, null).GET().build()).statusCode()).isEqualTo(403);
        assertThat(EmulatorSupport.send(request("exercises", null).GET().build()).statusCode()).isEqualTo(403);
    }

    @Test
    void authenticatedClientCanRead() throws Exception {
        String token = EmulatorSupport.fakeIdToken("aluno-1");
        HttpResponse<String> document = EmulatorSupport.send(request(DOC, token).GET().build());
        HttpResponse<String> list = EmulatorSupport.send(request("exercises", token).GET().build());

        assertThat(document.statusCode()).as(document.body()).isEqualTo(200);
        assertThat(list.statusCode()).as(list.body()).isEqualTo(200);
    }

    @Test
    void authenticatedClientCannotCreateUpdateOrDelete() throws Exception {
        String token = EmulatorSupport.fakeIdToken("personal-1");

        int create = EmulatorSupport.send(request("exercises/novo", token)
                .method("PATCH", HttpRequest.BodyPublishers.ofString(BODY)).build()).statusCode();
        int update = EmulatorSupport.send(request(DOC, token)
                .method("PATCH", HttpRequest.BodyPublishers.ofString(BODY)).build()).statusCode();
        int delete = EmulatorSupport.send(request(DOC, token).DELETE().build()).statusCode();

        assertThat(create).isEqualTo(403);
        assertThat(update).isEqualTo(403);
        assertThat(delete).isEqualTo(403);
    }

    @Test
    void adminCanCreateUpdateAndDelete() throws Exception {
        seedAdmin("admin-1");
        String token = EmulatorSupport.fakeIdToken("admin-1");

        int create = EmulatorSupport.send(request("muscles/NOVO", token)
                .method("PATCH", HttpRequest.BodyPublishers.ofString(BODY)).build()).statusCode();
        int update = EmulatorSupport.send(request(DOC, token)
                .method("PATCH", HttpRequest.BodyPublishers.ofString(BODY)).build()).statusCode();
        int delete = EmulatorSupport.send(request(DOC, token).DELETE().build()).statusCode();

        assertThat(create).isEqualTo(200);
        assertThat(update).isEqualTo(200);
        assertThat(delete).isEqualTo(200);
    }

    @Test
    void adminsCollectionIsProtected() throws Exception {
        seedAdmin("admin-1");
        String admin = EmulatorSupport.fakeIdToken("admin-1");
        String other = EmulatorSupport.fakeIdToken("outro");

        assertThat(EmulatorSupport.send(request("admins/admin-1", admin).GET().build()).statusCode()).isEqualTo(200);
        assertThat(EmulatorSupport.send(request("admins/admin-1", other).GET().build()).statusCode()).isEqualTo(403);
        // Ninguém se promove a administrador pelo cliente, nem um administrador.
        assertThat(EmulatorSupport.send(request("admins/outro", other)
                .method("PATCH", HttpRequest.BodyPublishers.ofString(BODY)).build()).statusCode()).isEqualTo(403);
        assertThat(EmulatorSupport.send(request("admins/outro", admin)
                .method("PATCH", HttpRequest.BodyPublishers.ofString(BODY)).build()).statusCode()).isEqualTo(403);
    }

    private static void seedAdmin(String uid) throws Exception {
        HttpResponse<String> created = EmulatorSupport.send(request("admins/" + uid, "owner")
                .method("PATCH", HttpRequest.BodyPublishers.ofString(BODY)).build());
        assertThat(created.statusCode()).as(created.body()).isEqualTo(200);
    }
}
