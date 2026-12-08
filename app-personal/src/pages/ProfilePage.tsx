import { type FormEvent, useState } from 'react';
import { Alert, Button, Card, Form, Spinner } from 'react-bootstrap';
import { useAuth } from '../context/authContext';
import { errorMessage, nameError } from '../utils/validation';
export function ProfilePage() {
  const { profile, updateName } = useAuth();
  const [name, setName] = useState(profile?.name ?? '');
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!profile) return null;
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setSaved(false);
    const invalid = nameError(name);
    if (invalid) {
      setError(invalid);
      return;
    }
    setBusy(true);
    try {
      await updateName(name.trim());
      setName(name.trim());
      setSaved(true);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card style={{ maxWidth: 520 }}>
      <Card.Body>
        <h1 className="h4 mb-3">Perfil</h1>
        {error && <Alert variant="danger" className="py-2">{error}</Alert>}
        {saved && <Alert variant="success" className="py-2">Perfil atualizado.</Alert>}
        <Form noValidate onSubmit={submit}>
          <Form.Group className="mb-3" controlId="profile-name">
            <Form.Label>Nome</Form.Label>
            <Form.Control value={name} onChange={(e) => setName(e.target.value)} disabled={busy} />
          </Form.Group>
          <Form.Group className="mb-3" controlId="profile-email">
            <Form.Label>E-mail</Form.Label>
            <Form.Control value={profile.email} readOnly disabled />
          </Form.Group>
          <Form.Group className="mb-3" controlId="profile-code">
            <Form.Label>Código público</Form.Label>
            <Form.Control value={profile.personalCode} readOnly disabled />
          </Form.Group>
          <Button variant='warning' type="submit" disabled={busy || name.trim() === profile.name}>
            {busy && <Spinner size="sm" className="me-2" />}Salvar
          </Button>
        </Form>
      </Card.Body>
    </Card>
  );
}
