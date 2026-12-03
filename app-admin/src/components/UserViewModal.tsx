import { Badge, Button, Modal } from 'react-bootstrap';
import type { Timestamp } from 'firebase/firestore';
import { type AppUser, ROLE_LABELS } from '../models/user';

interface Props {
  user: AppUser | null;
  onClose: () => void;
  onEdit: (user: AppUser) => void;
}

function formatDate(value?: Timestamp | null): string {
  return value ? value.toDate().toLocaleString('pt-BR') : '—';
}

export function UserViewModal({ user, onClose, onEdit }: Props) {
  return (
    <Modal show={user !== null} onHide={onClose} centered>
      {user && (
        <>
          <Modal.Header closeButton>
            <Modal.Title>{user.name}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <dl className="row mb-0">
              <dt className="col-sm-4">E-mail</dt>
              <dd className="col-sm-8">{user.email}</dd>
              <dt className="col-sm-4">Papéis</dt>
              <dd className="col-sm-8 d-flex gap-1 flex-wrap">
                {user.roles.map((role) => <Badge key={role} bg="secondary" className="fw-normal">{ROLE_LABELS[role] ?? role}</Badge>)}
              </dd>
              {user.personalCode && (
                <>
                  <dt className="col-sm-4">Código do personal</dt>
                  <dd className="col-sm-8"><code>{user.personalCode}</code></dd>
                </>
              )}
              <dt className="col-sm-4">Situação</dt>
              <dd className="col-sm-8">
                {user.active ? <Badge bg="success">Ativo</Badge> : <Badge bg="secondary">Inativo</Badge>}
              </dd>
              <dt className="col-sm-4">Conta Firebase</dt>
              <dd className="col-sm-8">{user.uid ? <code>{user.uid}</code> : <span className="text-muted">não vinculada</span>}</dd>
              <dt className="col-sm-4">Criado em</dt>
              <dd className="col-sm-8">{formatDate(user.createdAt)}</dd>
              <dt className="col-sm-4">Atualizado em</dt>
              <dd className="col-sm-8">{formatDate(user.updatedAt)}</dd>
            </dl>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={onClose}>Fechar</Button>
            <Button variant="primary" onClick={() => onEdit(user)}>Editar</Button>
          </Modal.Footer>
        </>
      )}
    </Modal>
  );
}
