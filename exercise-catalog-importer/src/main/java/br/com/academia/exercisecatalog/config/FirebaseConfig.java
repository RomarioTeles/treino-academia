package br.com.academia.exercisecatalog.config;

import com.google.cloud.firestore.Firestore;
import com.google.firebase.FirebaseApp;
import com.google.firebase.cloud.FirestoreClient;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Lazy;

/**
 * Disponibiliza {@link FirebaseApp} e {@link Firestore}.
 *
 * <p>Os beans são {@link Lazy}: o Firebase só é inicializado quando a importação acessa o Firestore
 * (com o Job desabilitado, a aplicação sobe sem exigir credenciais).
 */
@Configuration(proxyBeanMethods = false)
public class FirebaseConfig {

    @Bean(destroyMethod = "delete")
    @Lazy
    public FirebaseApp firebaseApp(FirebaseProperties properties) {
        try {
            return FirebaseInitializer.initialize(properties, System.getenv());
        } catch (FirebaseInitializationException e) {
            throw e;
        } catch (RuntimeException e) {
            throw new FirebaseInitializationException("Falha ao inicializar o Firebase Admin SDK: " + e.getMessage(), e);
        }
    }

    /** Encerrado junto com o {@link FirebaseApp} ({@code delete()}), por isso sem destroyMethod próprio. */
    @Bean(destroyMethod = "")
    @Lazy
    public Firestore firestore(FirebaseApp firebaseApp) {
        return FirestoreClient.getFirestore(firebaseApp);
    }
}
