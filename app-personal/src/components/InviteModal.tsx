import { useState } from 'react';
import { Alert, Button, Form, InputGroup, Modal, Spinner } from 'react-bootstrap';
import type { InviteResult } from '../models/student';

export interface InviteState {
  studentName: string;
  /** Texto exibido antes do resultado (ex.: confirmação do cadastro). */
  intro?: string;
  loading: boolean;
  result: InviteResult | null;
  error: string;
}

interface Props {
  state: InviteState | null;
  onRetry: () => void;
  onClose: () => void;
}

export function formatDate(value: number | null): string {
  return value ? new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—';
}

/** Link do convite, com copiar/compartilhar; em caso de falha, permite tentar novamente. */
export function InviteModal({ state, onRetry, onClose }: Props) {
  const [copied, setCopied] = useState(false);
  const link = state?.result?.link ?? '';
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const copy = async () => {
    await navigator.clipboard.writeText(link);
    setCopied(true);
  };

  const share = () => navigator.share({
    title: 'Convite',
    text: `Olá, ${state?.studentName}! Use este link para acessar o app do aluno:`,
    url: link,
  }).catch(() => undefined);

  return (
    <Modal show={state !== null} onHide={state?.loading ? undefined : () => { setCopied(false); onClose(); }} centered>
      <Modal.Header closeButton={!state?.loading}>
        <Modal.Title>Convite para {state?.studentName}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {state?.intro && <Alert variant="success" className="py-2">{state.intro}</Alert>}
        {state?.loading && <div className="text-center my-3"><Spinner /></div>}
        {state?.error && (
          <Alert variant="danger" className="py-2 mb-0">
            O convite não foi gerado: {state.error}
            <div className="mt-2">
              <Button size="sm" variant="outline-danger" onClick={onRetry}>Tentar novamente</Button>
            </div>
          </Alert>
        )}
        {state?.result && (
          <>
            <p className="mb-2">
              {state.result.reused ? 'Já existe um convite pendente para este aluno. ' : 'Convite gerado. '}
              Válido até <strong>{formatDate(state.result.invite.expiresAt)}</strong>.
            </p>
            <InputGroup>
              <Form.Control value={link} readOnly onFocus={(e) => e.target.select()} aria-label="Link do convite" />
              <Button variant="outline-primary" onClick={() => void copy()}>{copied ? 'Copiado!' : 'Copiar'}</Button>
              {canShare && <Button variant="outline-secondary" onClick={() => void share()}>Compartilhar</Button>}
            </InputGroup>
            <Form.Text>Envie o link ao aluno. Ele deve entrar com o e-mail cadastrado.</Form.Text>
          </>
        )}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={() => { setCopied(false); onClose(); }} disabled={state?.loading}>Fechar</Button>
      </Modal.Footer>
    </Modal>
  );
}
