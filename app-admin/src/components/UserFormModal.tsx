import { type FormEvent, useState } from 'react';
import { Alert, Badge, Button, Form, Modal, Spinner } from 'react-bootstrap';
import { type AppUser, ROLE_LABELS, USER_ROLES, type UserInput, type UserRole } from '../models/user';
import { DuplicateEmailError, createUser, updateUser } from '../services/userService';
import { errorMessage } from '../utils/labels';
import { type FormErrors, validateUser } from '../utils/validation';

/** O estado é iniciado a partir das props: o pai troca a `key` a cada abertura. */
interface Props {
  show: boolean;
  /** Usuário em edição; `null` para cadastro. */
  user: AppUser | null;
  onClose: () => void;
  onSaved: (input: UserInput, created: boolean) => void;
}

export function UserFormModal({ show, user, onClose, onSaved }: Props) {
  const editing = user !== null;
  const [form, setForm] = useState<UserInput>(() => user
    ? { name: user.name, email: user.email, roles: [...user.roles], active: user.active }
    : { name: '', email: '', roles: [], active: true });
  const [errors, setErrors] = useState<FormErrors>({});
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);

  const toggleRole = (role: UserRole, checked: boolean) => setForm((current) => ({
    ...current,
    roles: checked ? USER_ROLES.filter((r) => r === role || current.roles.includes(r)) : current.roles.filter((r) => r !== role),
  }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const validation = validateUser(form);
    setErrors(validation);
    setSaveError('');
    if (Object.keys(validation).length > 0) return;

    setSaving(true);
    try {
      if (user) await updateUser(user, form);
      else await createUser(form);
      onSaved(form, !editing);
    } catch (error) {
      if (error instanceof DuplicateEmailError) setErrors({ email: error.message });
      else setSaveError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal show={show} onHide={saving ? undefined : onClose} backdrop="static" centered>
      <Form noValidate onSubmit={submit}>
        <Modal.Header closeButton={!saving}>
          <Modal.Title>{editing ? 'Editar usuário' : 'Novo usuário'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {saveError && <Alert variant="danger">{saveError}</Alert>}
          <Form.Group className="mb-3" controlId="user-name">
            <Form.Label>Nome</Form.Label>
            <Form.Control value={form.name} isInvalid={Boolean(errors.name)} autoFocus
              onChange={(e) => setForm({ ...form, name: e.target.value })} />
            <Form.Control.Feedback type="invalid">{errors.name}</Form.Control.Feedback>
          </Form.Group>
          <Form.Group className="mb-3" controlId="user-email">
            <Form.Label>E-mail</Form.Label>
            <Form.Control type="email" value={form.email} isInvalid={Boolean(errors.email)}
              onChange={(e) => setForm({ ...form, email: e.target.value })} />
            <Form.Control.Feedback type="invalid">{errors.email}</Form.Control.Feedback>
            {user?.uid && <Form.Text>Usuário com conta vinculada: a alteração não muda o login do Firebase.</Form.Text>}
          </Form.Group>
          <Form.Group className="mb-3">
            <Form.Label>Papéis</Form.Label>
            <div>
              {USER_ROLES.map((role) => (
                <Form.Check key={role} inline type="checkbox" id={`role-${role}`} label={ROLE_LABELS[role]}
                  checked={form.roles.includes(role)} isInvalid={Boolean(errors.roles)}
                  onChange={(e) => toggleRole(role, e.target.checked)} />
              ))}
            </div>
            {errors.roles && <div className="text-danger small">{errors.roles}</div>}
            {form.roles.includes('PERSONAL') && (
              <Form.Text>
                Código do personal: {user?.personalCode
                  ? <Badge bg="info" className="fw-normal">{user.personalCode}</Badge>
                  : 'gerado automaticamente ao salvar.'}
              </Form.Text>
            )}
          </Form.Group>
          <Form.Check type="switch" id="user-active" label="Ativo"
            checked={form.active} onChange={(e) => setForm({ ...form, active: e.target.checked })} />
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving && <Spinner size="sm" className="me-2" />}{editing ? 'Salvar alterações' : 'Cadastrar'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
