package br.com.academia.exercisecatalog.batch;

import org.springframework.boot.ExitCodeGenerator;

/**
 * Código de saída da aplicação, definido ao final do Job.
 *
 * <ul>
 *   <li>{@value #SUCCESS}: sem falhas (ou Job não executado);</li>
 *   <li>{@value #JOB_FAILED}: o Job falhou (pasta inexistente, credenciais, erro inesperado);</li>
 *   <li>{@value #COMPLETED_WITH_FAILURES}: o Job concluiu, mas há itens com falha no relatório.</li>
 * </ul>
 */
public class ImportExitCodeGenerator implements ExitCodeGenerator {

    public static final int SUCCESS = 0;
    public static final int JOB_FAILED = 1;
    public static final int COMPLETED_WITH_FAILURES = 2;

    private volatile int exitCode = SUCCESS;

    void setExitCode(int exitCode) {
        this.exitCode = exitCode;
    }

    @Override
    public int getExitCode() {
        return exitCode;
    }
}
