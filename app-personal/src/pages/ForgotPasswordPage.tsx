import { type FormEvent, useState } from 'react';
import { Alert, Button, Form, Spinner } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { authErrorMessage, resetPassword } from '../services/authService';
import { emailError } from '../utils/validation';
export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    const invalid = emailError(email);
    if (invalid) {
      setError(invalid);
      return;
    }
    setBusy(true);
    try {
      await resetPassword(email);
      setSent(true);
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <AuthLayout title="Recuperar senha" subtitle="Enviaremos um link para redefinir a senha.">
      {error && <Alert variant="danger" className="py-2">{error}</Alert>}
      {sent && (
        <Alert variant="success" className="py-2">
          Se o e-mail estiver cadastrado, você receberá um link para redefinir a senha.
        </Alert>
      )}
      <Form noValidate onSubmit={submit}>
        <Form.Group className="mb-3" controlId="forgot-email">
          <Form.Label>E-mail</Form.Label>
          <Form.Control type="email" autoComplete="username" autoFocus value={email}
            onChange={(e) => setEmail(e.target.value)} disabled={busy} />
        </Form.Group>
        <Button variant='warning' type="submit" className="w-100" disabled={busy}>
          {busy && <Spinner size="sm" className="me-2" />}Enviar link
        </Button>
      </Form>
      <div className="mt-3 small text-center"><Link className='text-dark' to="/login">Voltar ao login</Link></div>
    </AuthLayout>
  );
}
