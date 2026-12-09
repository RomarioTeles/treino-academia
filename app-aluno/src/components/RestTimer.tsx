import { faPause, faPlay, faUndo } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useEffect, useState } from 'react';
import { Button, ProgressBar } from 'react-bootstrap';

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

  const progresso = Math.min(100, Math.max(0, ((seconds * 1000 - remainingMs) / (seconds * 1000)) * 100));

  return (
    <div className="d-flex flex-column">
      <label className='fw-bold'>Descanso:</label>
      <div className="d-flex align-items-center gap-2 my-2">
        <div className="d-flex align-items-center gap-2">
          {running ? (
            <Button size='sm' variant="warning"
              onClick={() => { setRemainingMs(Math.max(0, endsAt - Date.now())); setEndsAt(null); }}>
                <FontAwesomeIcon icon={faPause} />
              </Button>
          ) : (
            <Button size='sm' variant="warning" disabled={finished}
              onClick={() => setEndsAt(Date.now() + remainingMs)}>
              <FontAwesomeIcon icon={faPlay} />
            </Button>
          )}
          <Button size='sm' variant="outline-secondary" 
          onClick={() => { 
            setEndsAt(null); 
            let remainingMs = seconds * 1000;
            setRemainingMs(remainingMs);
            setEndsAt(Date.now() + remainingMs);
            }}> <FontAwesomeIcon icon={faUndo} /></Button>
        </div>
        <ProgressBar
          now={progresso}
          min={0}
          max={100}
          className="w-100"
          variant={'warning'}
        />
        <span className={`fw-semibold fs-5 ms-2 font-monospace`} aria-live="polite">
          {mmss(remainingMs / 1000)}
        </span>
      </div>
    </div>
  );
}
