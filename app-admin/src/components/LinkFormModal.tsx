import { type FormEvent, useState } from 'react';
import { Alert, Button, Form, Modal, Spinner } from 'react-bootstrap';
import type { AppUser } from '../models/user';
import { createLink } from '../services/linkService';
import { errorMessage } from '../utils/labels';

interface Props {
  show: boolean;
  users: AppUser[];
  /** Pré-seleção (ex.: filtro de personal ou aluno ativo na tela). */
  initialPersonalId?: string;
  initialStudentId?: string;
  onClose: () => void;
  onSaved: (created: boolean, personal: AppUser, student: AppUser) => void;
}

const option = (user: AppUser) => <option key={user.id} value={user.id}>{user.name} — {user.email}</option>;

/** O estado é iniciado a partir das props: o pai troca a `key` a cada abertura. */
export function LinkFormModal({ show, users, initialPersonalId = '', initialStudentId = '', onClose, onSaved }: Props) {
  const [personalId, setPersonalId] = useState(initialPersonalId);
  const [studentId, setStudentId] = useState(initialStudentId);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const active = users.filter((u) => u.active);
  const personals = active.filter((u) => u.roles.includes('PERSONAL') && u.id !== studentId);
  const students = active.filter((u) => u.roles.includes('STUDENT') && u.id !== personalId);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setSaving(true);
    try {
      const created = await createLink(personalId, studentId);
      const find = (id: string) => users.find((u) => u.id === id)!;
      onSaved(created, find(personalId), find(studentId));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal show={show} onHide={saving ? undefined : onClose} backdrop="static" centered>
      <Form noValidate onSubmit={submit}>
        <Modal.Header closeButton={!saving}>
          <Modal.Title>Novo vínculo</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {error && <Alert variant="danger">{error}</Alert>}
          <Form.Group className="mb-3" controlId="link-personal">
            <Form.Label>Personal</Form.Label>
            <Form.Select value={personalId} onChange={(e) => setPersonalId(e.target.value)}>
              <option value="">Selecione…</option>
              {personals.map(option)}
            </Form.Select>
          </Form.Group>
          <Form.Group controlId="link-student">
            <Form.Label>Aluno</Form.Label>
            <Form.Select value={studentId} onChange={(e) => setStudentId(e.target.value)}>
              <option value="">Selecione…</option>
              {students.map(option)}
            </Form.Select>
            <Form.Text>Somente usuários ativos com o papel correspondente.</Form.Text>
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" variant="primary" disabled={saving || !personalId || !studentId}>
            {saving && <Spinner size="sm" className="me-2" />}Vincular
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
