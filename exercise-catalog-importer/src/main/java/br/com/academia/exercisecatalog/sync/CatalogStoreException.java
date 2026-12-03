package br.com.academia.exercisecatalog.sync;

/** Falha de leitura/gravação no catálogo após esgotar as novas tentativas. */
public class CatalogStoreException extends RuntimeException {

    public CatalogStoreException(String message, Throwable cause) {
        super(message, cause);
    }
}
