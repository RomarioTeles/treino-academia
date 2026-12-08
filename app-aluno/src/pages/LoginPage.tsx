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
    <AuthLayout title="Entrar" subtitle="Acesse com sua conta de aluno.">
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
      <div className="mt-3 small text-center"><Link className='text-dark' to="/recuperar-senha">Esqueci a senha</Link></div>
      <p className="text-muted small text-center mt-3 mb-0">
        Ainda não tem conta? Use o link de convite enviado pelo seu personal.
      </p>
    </AuthLayout>
  );
}
