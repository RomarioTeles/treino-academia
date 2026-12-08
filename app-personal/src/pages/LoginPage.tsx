import { type FormEvent, useState } from 'react';
import { Alert, Button, Form, Spinner } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { authErrorMessage, signIn } from '../services/authService';
export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Informe e-mail e senha.');
      return;
    }
    setBusy(true);
    try {
      await signIn(email, password); // o AuthProvider reage à mudança de usuário
    } catch (e) {
      setError(authErrorMessage(e));
      setBusy(false);
    }
  };
  return (
    <AuthLayout title="Entrar" subtitle="Acesse com sua conta de personal.">
      {error && <Alert variant="danger" className="py-2">{error}</Alert>}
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
        <Button variant='warning' type="submit" className="w-100" disabled={busy}>
          {busy && <Spinner size="sm" className="me-2" />}Entrar
        </Button>
      </Form>
      <div className="d-flex justify-content-between mt-3 small">
        <Link className='text-dark' to="/recuperar-senha">Esqueci a senha</Link>
        <Link className='text-dark' to="/cadastro">Criar conta</Link>
      </div>
    </AuthLayout>
  );
}
