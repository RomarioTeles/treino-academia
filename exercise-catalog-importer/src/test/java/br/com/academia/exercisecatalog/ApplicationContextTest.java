package br.com.academia.exercisecatalog;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Arrays;
import java.util.Objects;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ApplicationContext;
import org.springframework.stereotype.Controller;
import org.springframework.util.ClassUtils;

/**
 * O contexto sobe sem credenciais (Firebase sob demanda) e não há API REST: nem a camada web está no
 * classpath.
 */
@SpringBootTest
class ApplicationContextTest {

    @Autowired
    ApplicationContext context;

    @Test
    void startsWithoutFirebaseCredentialsWhenJobIsDisabled() {
        assertThat(context.getBean("exerciseImportJob")).isNotNull();
    }

    @Test
    void hasNoWebLayerNorControllers() {
        assertThat(ClassUtils.isPresent("org.springframework.web.bind.annotation.RestController", null))
                .as("spring-web não deve estar no classpath").isFalse();
        assertThat(Arrays.stream(context.getBeanDefinitionNames())
                .map(context::getType)
                .filter(Objects::nonNull)
                .filter(type -> type.isAnnotationPresent(Controller.class)))
                .isEmpty();
    }
}
