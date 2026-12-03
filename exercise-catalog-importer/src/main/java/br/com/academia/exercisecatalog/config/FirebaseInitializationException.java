package br.com.academia.exercisecatalog.config;

/** Falha ao inicializar o Firebase Admin SDK (credenciais ou configuração). Nunca contém segredos. */
public class FirebaseInitializationException extends RuntimeException {

    public FirebaseInitializationException(String message) {
        super(message);
    }

    public FirebaseInitializationException(String message, Throwable cause) {
        super(message, cause);
    }
}
