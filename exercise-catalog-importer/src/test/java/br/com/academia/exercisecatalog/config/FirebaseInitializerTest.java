package br.com.academia.exercisecatalog.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.google.firebase.FirebaseApp;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class FirebaseInitializerTest {

    @TempDir
    Path dir;

    @Test
    void emulatorModeDoesNotRequireRealCredentials() {
        FirebaseApp app = FirebaseInitializer.initialize(new FirebaseProperties("demo-test", ""),
                Map.of(FirebaseInitializer.EMULATOR_HOST_ENV, "localhost:8080"));
        try {
            assertThat(app.getOptions().getProjectId()).isEqualTo("demo-test");
        } finally {
            app.delete();
        }
    }

    @Test
    void eachInitializationGetsAUniqueAppName() {
        Map<String, String> env = Map.of(FirebaseInitializer.EMULATOR_HOST_ENV, "localhost:8080");
        FirebaseApp first = FirebaseInitializer.initialize(new FirebaseProperties("demo-test", ""), env);
        FirebaseApp second = FirebaseInitializer.initialize(new FirebaseProperties("demo-test", ""), env);
        try {
            assertThat(first.getName()).isNotEqualTo(second.getName());
        } finally {
            first.delete();
            second.delete();
        }
    }

    @Test
    void missingCredentialsFileIsReportedWithItsPath() {
        Path missing = dir.resolve("nao-existe.json");
        assertThatThrownBy(() -> FirebaseInitializer.initialize(new FirebaseProperties("p", missing.toString()), Map.of()))
                .isInstanceOf(FirebaseInitializationException.class)
                .hasMessageContaining("Arquivo de credenciais não encontrado")
                .hasMessageContaining("nao-existe.json");
    }

    @Test
    void invalidCredentialsFileDoesNotLeakItsContent() throws Exception {
        Path file = Files.writeString(dir.resolve("credencial.json"), "{\"segredo\":\"NAO-PODE-VAZAR\"}");
        assertThatThrownBy(() -> FirebaseInitializer.initialize(new FirebaseProperties("p", file.toString()), Map.of()))
                .isInstanceOf(FirebaseInitializationException.class)
                .hasMessageContaining("Arquivo de credenciais inválido")
                .hasMessageNotContaining("NAO-PODE-VAZAR");
    }

    @Test
    void projectIdIsRequiredWhenCredentialsDoNotProvideOne() {
        assertThatThrownBy(() -> FirebaseInitializer.initialize(new FirebaseProperties(" ", ""),
                Map.of(FirebaseInitializer.EMULATOR_HOST_ENV, "localhost:8080")))
                .isInstanceOf(FirebaseInitializationException.class)
                .hasMessageContaining("FIREBASE_PROJECT_ID");
    }
}
