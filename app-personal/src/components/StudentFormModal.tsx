import { type FormEvent, useState } from 'react';
import { Alert, Button, Form, Modal, Spinner } from 'react-bootstrap';
import type { Student } from '../models/student';
import { functionErrorMessage, preRegisterStudent, updateStudentName } from '../services/studentService';
import { emailError, nameError } from '../utils/validation';

interface Props {
  show: boolean;
  /** Aluno em edição; `null` para pré-cadastro. */
  student: Student | null;
  onClose: () => void;
  /** `registered` é informado no pré-cadastro, para a geração automática do convite. */
  onSaved: (message: string, registered?: { id: string; name: string }) => void;
}

/** O estado é iniciado a partir das props: o pai troca a `key` a cada abertura. */
export function StudentFormModal({ show, student, onClose, onSaved }: Props) {
  const editing = student !== null;
  const [name, setName] = useState(student?.name ?? '');
  const [email, setEmail] = useState(student?.email ?? '');
  const [errors, setErrors] = useState<{ name?: string; email?: string }>({});
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const validation = { name: nameError(name), email: editing ? undefined : emailError(email) };
    setErrors(validation);
    setError('');
    if (validation.name || validation.email) return;

    setSaving(true);
    try {
      if (student) {
        await updateStudentName(student.id, name);
        onSaved(`Aluno "${name.trim()}" atualizado.`);
      } else {
        const result = await preRegisterStudent(name, email);
        onSaved(result.reactivated
          ? 'Aluno vinculado novamente.'
          : result.created ? `Aluno "${name.trim()}" cadastrado e vinculado.` : 'Aluno já cadastrado: vínculo criado.',
        { id: result.studentId, name: name.trim() });
      }
    } catch (e) {
      setError(functionErrorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal show={show} onHide={saving ? undefined : onClose} backdrop="static" centered>
      <Form noValidate onSubmit={submit}>
        <Modal.Header closeButton={!saving}>
          <Modal.Title>{editing ? 'Editar aluno' : 'Novo aluno'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {error && <Alert variant="danger" className="py-2">{error}</Alert>}
          <Form.Group className="mb-3" controlId="student-name">
            <Form.Label>Nome</Form.Label>
            <Form.Control value={name} autoFocus isInvalid={Boolean(errors.name)} disabled={saving}
              onChange={(e) => setName(e.target.value)} />
            <Form.Control.Feedback type="invalid">{errors.name}</Form.Control.Feedback>
          </Form.Group>
          <Form.Group controlId="student-email">
            <Form.Label>E-mail</Form.Label>
            <Form.Control type="email" value={email} readOnly={editing} disabled={editing || saving}
              isInvalid={Boolean(errors.email)} onChange={(e) => setEmail(e.target.value)} />
            <Form.Control.Feedback type="invalid">{errors.email}</Form.Control.Feedback>
            {!editing && (
              <Form.Text>Se o e-mail já estiver cadastrado, o aluno existente é vinculado a você (o nome dele não muda).</Form.Text>
            )}
          </Form.Group>
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button variant='warning' type="submit" disabled={saving}>
            {saving && <Spinner size="sm" className="me-2" />}{editing ? 'Salvar' : 'Cadastrar'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
