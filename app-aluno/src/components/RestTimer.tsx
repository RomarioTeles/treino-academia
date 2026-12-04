import { faClock, faPause, faPlay, faTrash } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useEffect, useState } from 'react';
import { Button, ButtonGroup } from 'react-bootstrap';

function mmss(totalSeconds: number): string {
  const s = Math.max(0, Math.ceil(totalSeconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * Temporizador de descanso do exercício (duração = `restSeconds` prescrito). Iniciar, pausar e
 * reiniciar; mostra o tempo restante. Estado apenas na tela (não é gravado).
 */
export function RestTimer({ seconds }: { seconds: number }) {
  const [remainingMs, setRemainingMs] = useState(seconds * 1000);
  /** Momento previsto para o fim enquanto está rodando; `null` = parado/pausado. */
  const [endsAt, setEndsAt] = useState<number | null>(null);

  useEffect(() => {
    if (endsAt === null) return undefined;
    const tick = () => {
      const left = endsAt - Date.now();
      if (left <= 0) {
        setRemainingMs(0);
        setEndsAt(null);
      } else {
        setRemainingMs(left);
      }
    };
    const timer = window.setInterval(tick, 250);
    return () => window.clearInterval(timer);
  }, [endsAt]);

  if (seconds <= 0) return null;
  const running = endsAt !== null;
  const finished = remainingMs <= 0;

  return (
    <div className="d-flex align-items-center gap-2 mt-2">
      <span className="fs-5 text-muted">
        <FontAwesomeIcon icon={faClock}/>
      </span>
      <span className={`fw-semibold font-monospace fs-5 ${finished ? 'text-success' : ''}`} aria-live="polite">
        {finished ? 'Concluído' : mmss(remainingMs / 1000)}
      </span>
        {running ? (
          <Button size='sm' variant="outline-secondary"
            onClick={() => { setRemainingMs(Math.max(0, endsAt - Date.now())); setEndsAt(null); }}><FontAwesomeIcon icon={faPause}/></Button>
        ) : (
          <Button size='sm' variant="outline-primary" disabled={finished}
            onClick={() => setEndsAt(Date.now() + remainingMs)}>
            <FontAwesomeIcon icon={faPlay}/>
          </Button>
        )}
        <Button size='sm' variant="outline-secondary" onClick={() => { setEndsAt(null); setRemainingMs(seconds * 1000); }}> <FontAwesomeIcon icon={faTrash}/></Button>
    </div>
  );
}
