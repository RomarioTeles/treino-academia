package br.com.academia.exercisecatalog.config;

import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.SerializationFeature;
import tools.jackson.databind.json.JsonMapper;

/**
 * Mappers Jackson 3 usados pelo importador. Criados aqui (e não como beans) para não depender
 * nem interferir na configuração Jackson do Spring Boot.
 */
public final class JsonMappers {

    private JsonMappers() {
    }

    /** Leitura dos JSONs de origem. Campos desconhecidos são permitidos (preservados no mapa bruto). */
    public static JsonMapper reader() {
        return JsonMapper.builder()
                .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
                .build();
    }

    /** Serialização canônica para hash: chaves de mapas em ordem alfabética, sem indentação. */
    public static JsonMapper canonical() {
        return JsonMapper.builder()
                .enable(SerializationFeature.ORDER_MAP_ENTRIES_BY_KEYS)
                .disable(SerializationFeature.INDENT_OUTPUT)
                .build();
    }

    /** Relatórios legíveis. */
    public static JsonMapper report() {
        return JsonMapper.builder()
                .enable(SerializationFeature.INDENT_OUTPUT)
                .build();
    }
}
