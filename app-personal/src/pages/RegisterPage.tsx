import { type FormEvent, useState } from 'react';
import { Alert, Button, Form, Spinner } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { NotAuthorizedError, authErrorMessage, normalizeEmail, register } from '../services/authService';
import { emailError, errorMessage, nameError, passwordError } from '../utils/validation';
export function RegisterPage() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Partial<Record<'name' | 'email' | 'password', string>>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    const found = { name: nameError(name), email: emailError(email), password: passwordError(password) };
    setErrors(found);
    if (found.name || found.email || found.password) return;
    setBusy(true);
    try {
      // Sucesso: o AuthProvider detecta a nova sessão e mostra a tela de verificação de e-mail.
      await register(name, email, password);
    } catch (e) {
      if (e instanceof NotAuthorizedError) {
        navigate('/nao-autorizado', { state: { email: normalizeEmail(email) } });
        return;
      }
      setError(e instanceof Error && 'code' in e ? authErrorMessage(e) : errorMessage(e));
      setBusy(false);
    }
  };
  return (
    <AuthLayout title="Criar conta" subtitle="Disponível somente para personais pré-cadastrados pelo administrador.">
      {error && <Alert variant="danger" className="py-2">{error}</Alert>}
      <Form noValidate onSubmit={submit}>
        <Form.Group className="mb-3" controlId="reg-name">
          <Form.Label>Nome</Form.Label>
          <Form.Control autoComplete="name" autoFocus value={name} isInvalid={!!errors.name}
            onChange={(e) => setName(e.target.value)} disabled={busy} />
          <Form.Control.Feedback type="invalid">{errors.name}</Form.Control.Feedback>
        </Form.Group>
        <Form.Group className="mb-3" controlId="reg-email">
          <Form.Label>E-mail</Form.Label>
          <Form.Control type="email" autoComplete="username" value={email} isInvalid={!!errors.email}
            onChange={(e) => setEmail(e.target.value)} disabled={busy} />
          <Form.Control.Feedback type="invalid">{errors.email}</Form.Control.Feedback>
        </Form.Group>
        <Form.Group className="mb-3" controlId="reg-password">
          <Form.Label>Senha</Form.Label>
          <Form.Control type="password" autoComplete="new-password" value={password} isInvalid={!!errors.password}
            onChange={(e) => setPassword(e.target.value)} disabled={busy} />
          <Form.Control.Feedback type="invalid">{errors.password}</Form.Control.Feedback>
        </Form.Group>
        <Button variant='warning' type="submit" className="w-100" disabled={busy}>
          {busy && <Spinner size="sm" className="me-2" />}Criar conta
        </Button>
      </Form>
      <div className="mt-3 small text-center">
        Já tem conta? <Link className='text-dark' to="/login">Entrar</Link>
      </div>
    </AuthLayout>
  );
}
