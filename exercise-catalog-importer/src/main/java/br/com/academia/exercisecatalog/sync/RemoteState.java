package br.com.academia.exercisecatalog.sync;

/**
 * Estado atual de um documento no Firestore.
 *
 * @param exists se o documento existe
 * @param contentHash valor de {@code _metadata.contentHash}; {@code null} se ausente
 */
public record RemoteState(boolean exists, String contentHash) {

    public static final RemoteState MISSING = new RemoteState(false, null);
}
