import { type ReactNode, useState } from 'react';
import { Alert, Button, Modal, Spinner } from 'react-bootstrap';

interface Props<T extends { id: string; name: string }> {
  /** Item a excluir; `null` mantém o modal fechado. */
  target: T | null;
  title: string;
  /** Aviso exibido no modal. */
  warning?: ReactNode;
  /** Quando informado, a exclusão fica bloqueada e o motivo é exibido. */
  blockedReason?: ReactNode;
  onCancel: () => void;
  onConfirm: (target: T) => Promise<void>;
}

export function DeleteConfirmModal<T extends { id: string; name: string }>(
  { target, title, warning, blockedReason, onCancel, onConfirm }: Props<T>,
) {
  const [deleting, setDeleting] = useState(false);

  const confirm = async () => {
    if (!target) return;
    setDeleting(true);
    try {
      await onConfirm(target);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Modal show={target !== null} onHide={deleting ? undefined : onCancel} centered>
      <Modal.Header closeButton={!deleting}>
        <Modal.Title>{title}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <p>Confirma a exclusão do item abaixo?</p>
        <p className="mb-1"><strong>{target?.name}</strong></p>
        <p>ID: <code>{target?.id}</code></p>
        {blockedReason
          ? <Alert variant="danger" className="mb-0 small">{blockedReason}</Alert>
          : warning && <Alert variant="warning" className="mb-0 small">{warning}</Alert>}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={onCancel} disabled={deleting}>Cancelar</Button>
        <Button variant="danger" onClick={confirm} disabled={deleting || Boolean(blockedReason)}>
          {deleting && <Spinner size="sm" className="me-2" />}Excluir
        </Button>
      </Modal.Footer>
    </Modal>
  );
}
