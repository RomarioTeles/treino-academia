import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Alert, Button, Form, Spinner } from 'react-bootstrap';
import { Link, useSearchParams } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { LoadError, Loading } from '../components/Guards';
import { useAuth } from '../context/authContext';
import type { InviteCheck } from '../models/student';
import { authErrorMessage, registerFromInvite } from '../services/authService';
import { checkInvite, pendingToken } from '../services/inviteService';
import { errorMessage, nameError, passwordError } from '../utils/validation';
import { UnlinkedPage } from './UnlinkedPage';
import { VerifyEmailPage } from './VerifyEmailPage';

const CLOSED: Record<Exclude<InviteCheck['status'], 'PENDING'>, { title: string; text: string }> = {
  INVALID: { title: 'Link inválido', text: 'Este link de convite não é válido. Confira o link recebido ou peça um novo ao seu personal.' },
  EXPIRED: { title: 'Convite expirado', text: 'Este convite expirou. Peça um novo convite ao seu personal.' },
  CANCELED: { title: 'Convite cancelado', text: 'Este convite foi cancelado. Peça um novo convite ao seu personal.' },
  USED: { title: 'Convite já utilizado', text: 'Este convite já foi usado. Entre com a sua conta.' },
};

/**
 * `/convite?token=...`: consulta o convite (validação prévia) e conduz o cadastro. A validação
 * definitiva e a associação ao cadastro acontecem em `acceptStudentInvite`, chamada pelo AuthProvider
 * quando o e-mail estiver verificado.
 */
export function InvitePage() {
  const [params] = useSearchParams();
  const token = params.get('token')?.trim() ?? '';
  const session = useAuth();
  const [check, setCheck] = useState<InviteCheck | null>(null);
  const [checkError, setCheckError] = useState('');
  const refreshed = useRef(false);

  useEffect(() => {
    if (!token) {
      setCheck({ status: 'INVALID' });
      return;
    }
    checkInvite(token)
      .then((result) => {
        if (result.status === 'PENDING') pendingToken.set(token);
        setCheck(result);
      })
      .catch((e) => setCheckError(errorMessage(e)));
  }, [token]);

  // Já logado e verificado, mas sem cadastro: com o token guardado, reavalia para aceitar o convite.
  useEffect(() => {
    if (check?.status === 'PENDING' && session.status === 'unlinked' && !refreshed.current) {
      refreshed.current = true;
      void session.refresh();
    }
  }, [check, session]);

  if (session.status === 'ready') {
    return (
      <AuthLayout title="Cadastro concluído">
        <p>Sua conta de aluno está ativa.</p>
        <Link to="/" className="btn btn-primary w-100">Acessar o app</Link>
      </AuthLayout>
    );
  }
  if (checkError) {
    return (
      <AuthLayout title="Não foi possível verificar o convite">
        <Alert variant="danger" className="py-2">{checkError}</Alert>
        <Button className="w-100" onClick={() => window.location.reload()}>Tentar novamente</Button>
      </AuthLayout>
    );
  }
  if (!check || session.status === 'loading') return <Loading />;
  if (check.status !== 'PENDING') {
    const closed = CLOSED[check.status];
    return (
      <AuthLayout title={closed.title}>
        <p>{closed.text}</p>
        <Link to="/login" className="btn btn-outline-primary w-100">Ir para o login</Link>
      </AuthLayout>
    );
  }
  switch (session.status) {
    case 'unverified':
      return <VerifyEmailPage />;
    case 'unlinked':
      return <UnlinkedPage />;
    case 'error':
      return <LoadError />;
    default:
      return <RegisterForm email={check.email ?? ''} />;
  }
}

function RegisterForm({ email }: { email: string }) {
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    const invalid = nameError(name) ?? passwordError(password)
      ?? (password !== confirm ? 'A confirmação da senha não confere.' : undefined);
    if (invalid) {
      setError(invalid);
      return;
    }
    setBusy(true);
    try {
      await registerFromInvite(name, email, password); // o AuthProvider passa a exigir a verificação
    } catch (e) {
      setError(authErrorMessage(e));
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Criar conta" subtitle="Você foi convidado pelo seu personal.">
      {error && <Alert variant="danger" className="py-2">{error}</Alert>}
      <Form noValidate onSubmit={submit}>
        <Form.Group className="mb-3" controlId="register-name">
          <Form.Label>Nome</Form.Label>
          <Form.Control autoComplete="name" autoFocus value={name} onChange={(e) => setName(e.target.value)} disabled={busy} />
        </Form.Group>
        <Form.Group className="mb-3" controlId="register-email">
          <Form.Label>E-mail</Form.Label>
          <Form.Control type="email" autoComplete="username" value={email} readOnly disabled />
          <Form.Text>O e-mail do convite não pode ser alterado.</Form.Text>
        </Form.Group>
        <Form.Group className="mb-3" controlId="register-password">
          <Form.Label>Senha</Form.Label>
          <Form.Control type="password" autoComplete="new-password" value={password}
            onChange={(e) => setPassword(e.target.value)} disabled={busy} />
          <Form.Text>Pelo menos 8 caracteres.</Form.Text>
        </Form.Group>
        <Form.Group className="mb-3" controlId="register-confirm">
          <Form.Label>Confirmar senha</Form.Label>
          <Form.Control type="password" autoComplete="new-password" value={confirm}
            onChange={(e) => setConfirm(e.target.value)} disabled={busy} />
        </Form.Group>
        <Button variant='warning' type="submit" className="w-100" disabled={busy}>
          {busy && <Spinner size="sm" className="me-2" />}Criar conta
        </Button>
      </Form>
      <p className="text-muted small text-center mt-3 mb-0">
        Já tem conta com este e-mail? <Link to="/login">Entre</Link> para aceitar o convite.
      </p>
    </AuthLayout>
  );
}
