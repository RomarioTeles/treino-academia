import { Button, Container, Spinner } from 'react-bootstrap';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/authContext';
import { UnauthorizedPage } from '../pages/UnauthorizedPage';
import { VerifyEmailPage } from '../pages/VerifyEmailPage';
function Loading() {
  return (
    <Container className="d-flex justify-content-center align-items-center" style={{ minHeight: '100vh' }}>
      <Spinner />
    </Container>
  );
}
/** Rotas autenticadas: exige sessão, e-mail verificado e conta associada a um pré-cadastro ativo. */
export function RequireAccess() {
  const { status, error, user, refresh } = useAuth();
  switch (status) {
    case 'loading':
      return <Loading />;
    case 'signed-out':
      return <Navigate to="/login" replace />;
    case 'unverified':
      return <VerifyEmailPage />;
    case 'unauthorized':
      return <UnauthorizedPage />;
    case 'error':
      return (
        <Container className="d-flex flex-column justify-content-center align-items-center text-center" style={{ minHeight: '100vh' }}>
          <h1 className="h4">Não foi possível carregar sua conta</h1>
          <p className="text-danger small">{error}</p>
          <Button onClick={() => void refresh()} disabled={!user}>Tentar novamente</Button>
        </Container>
      );
    default:
      return <Outlet />;
  }
}
/** Telas públicas (login, cadastro, recuperação): quem já tem sessão vai para a área autenticada. */
export function PublicOnly() {
  const { status } = useAuth();
  if (status === 'loading') return <Loading />;
  if (status !== 'signed-out') return <Navigate to="/" replace />;
  return <Outlet />;
}
