import { Button } from 'react-bootstrap';
import { Link, useLocation } from 'react-router-dom';
import { AuthLayout } from '../components/AuthLayout';
import { useAuth } from '../context/authContext';
import { logout } from '../services/authService';
/** Aviso de e-mail não autorizado: após o cadastro recusado (rota pública) ou com sessão sem pré-cadastro ativo. */
export function UnauthorizedPage() {
  const { user } = useAuth();
  const location = useLocation();
  const email = user?.email ?? (location.state as { email?: string } | null)?.email;
  return (
    <AuthLayout title="E-mail não autorizado">
      <p>
        {email ? <>O e-mail <strong>{email}</strong> não</> : <>Este e-mail não</>} possui pré-cadastro ativo de personal.
      </p>
      <p className="text-muted small">Entre em contato com o administrador para solicitar ou regularizar o seu cadastro.</p>
      {user
        ? <Button variant="outline-secondary" onClick={() => void logout()}>Sair</Button>
        : <Link to="/login">Voltar ao login</Link>}
    </AuthLayout>
  );
}
