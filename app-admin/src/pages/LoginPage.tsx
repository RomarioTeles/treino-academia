import { type FormEvent, useState } from 'react';
import { Alert, Button, Card, Container, Form, Spinner } from 'react-bootstrap';
import { usingEmulator } from '../config/firebase';
import { authErrorMessage, resetPassword, signIn } from '../services/authService';

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setInfo('');
    if (!email.trim() || !password) {
      setError('Informe e-mail e senha.');
      return;
    }
    setBusy(true);
    try {
      await signIn(email, password); // o App reage à mudança de usuário
    } catch (e) {
      setError(authErrorMessage(e));
      setBusy(false);
    }
  };

  const forgot = async () => {
    setError('');
    setInfo('');
    if (!email.trim()) {
      setError('Informe o e-mail para receber o link de redefinição.');
      return;
    }
    setBusy(true);
    try {
      await resetPassword(email);
      setInfo('Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha.');
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Container className="d-flex justify-content-center align-items-center" style={{ minHeight: '100vh' }}>
      <Card style={{ width: '100%', maxWidth: 400 }}>
        <Card.Body className="p-4">
          <h1 className="h4 mb-1">Academia · Admin</h1>
          <p className="text-muted small mb-4">
            Entre com sua conta de administrador.
            {usingEmulator && <> <strong>(Firebase Emulator)</strong></>}
          </p>
          {error && <Alert variant="danger" className="py-2">{error}</Alert>}
          {info && <Alert variant="success" className="py-2">{info}</Alert>}
          <Form noValidate onSubmit={submit}>
            <Form.Group className="mb-3" controlId="login-email">
              <Form.Label>E-mail</Form.Label>
              <Form.Control type="email" autoComplete="username" autoFocus value={email}
                onChange={(e) => setEmail(e.target.value)} disabled={busy} />
            </Form.Group>
            <Form.Group className="mb-3" controlId="login-password">
              <Form.Label>Senha</Form.Label>
              <Form.Control type="password" autoComplete="current-password" value={password}
                onChange={(e) => setPassword(e.target.value)} disabled={busy} />
            </Form.Group>
            <Button type="submit" className="w-100" disabled={busy}>
              {busy && <Spinner size="sm" className="me-2" />}Entrar
            </Button>
            <Button variant="link" size="sm" className="w-100 mt-2" onClick={forgot} disabled={busy}>
              Esqueci a senha
            </Button>
          </Form>
        </Card.Body>
      </Card>
    </Container>
  );
}
