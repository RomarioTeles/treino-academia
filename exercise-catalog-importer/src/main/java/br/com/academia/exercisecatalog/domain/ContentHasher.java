package br.com.academia.exercisecatalog.domain;

import br.com.academia.exercisecatalog.config.JsonMappers;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.Map;
import tools.jackson.databind.json.JsonMapper;

/**
 * Calcula o hash de conteúdo de um exercício: SHA-256 do JSON canônico (chaves ordenadas em todos os
 * níveis, ordem das listas preservada, UTF-8), excluindo o campo administrativo {@code _metadata}.
 *
 * <p>O resultado independe da ordem das chaves no arquivo e muda quando qualquer valor muda.
 */
public class ContentHasher {

    private final JsonMapper canonicalMapper = JsonMappers.canonical();

    public String hash(Map<String, Object> data) {
        return HexFormat.of().formatHex(sha256(canonicalBytes(data)));
    }

    /** JSON canônico usado no hash (também serve para estimar o tamanho do documento). */
    public byte[] canonicalBytes(Map<String, Object> data) {
        Map<String, Object> content = new LinkedHashMap<>(data);
        content.remove(ExerciseDocument.METADATA_FIELD);
        return canonicalMapper.writeValueAsBytes(content);
    }

    private static byte[] sha256(byte[] bytes) {
        try {
            return MessageDigest.getInstance("SHA-256").digest(bytes);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 indisponível na JVM", e);
        }
    }
}
