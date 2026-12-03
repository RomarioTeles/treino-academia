import { Button, Container, Spinner } from 'react-bootstrap';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/authContext';
import { UnlinkedPage } from '../pages/UnlinkedPage';
import { VerifyEmailPage } from '../pages/VerifyEmailPage';
export function Loading() {
  return (
    <Container className="d-flex justify-content-center align-items-center" style={{ minHeight: '100vh' }}>
      <Spinner />
    </Container>
  );
}
export function LoadError() {
  const { error, user, refresh } = useAuth();
  return (
    <Container className="d-flex flex-column justify-content-center align-items-center text-center" style={{ minHeight: '100vh' }}>
      <h1 className="h4">Não foi possível carregar sua conta</h1>
      <p className="text-danger small">{error}</p>
      <Button onClick={() => void refresh()} disabled={!user}>Tentar novamente</Button>
    </Container>
  );
}
/** Rotas autenticadas: exige sessão, e-mail verificado e conta associada a um cadastro de aluno. */
export function RequireAccess() {
  const { status } = useAuth();
  switch (status) {
    case 'loading':
      return <Loading />;
    case 'signed-out':
      return <Navigate to="/login" replace />;
    case 'unverified':
      return <VerifyEmailPage />;
    case 'unlinked':
      return <UnlinkedPage />;
    case 'error':
      return <LoadError />;
    default:
      return <Outlet />;
  }
}
/** Telas públicas (login, recuperação): quem já tem sessão vai para a área autenticada. */
export function PublicOnly() {
  const { status } = useAuth();
  if (status === 'loading') return <Loading />;
  if (status !== 'signed-out') return <Navigate to="/" replace />;
  return <Outlet />;
}
