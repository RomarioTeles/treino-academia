import { Alert, Button } from 'react-bootstrap';
import { AuthLayout } from '../components/AuthLayout';
import { useAuth } from '../context/authContext';
import { logout } from '../services/authService';
/** E-mail verificado, mas a conta não está associada a um cadastro de aluno. */
export function UnlinkedPage() {
  const { user, error } = useAuth();
  return (
    <AuthLayout title="Conta sem cadastro de aluno">
      {error && <Alert variant="danger" className="py-2">{error}</Alert>}
      <p>
        A conta <strong>{user?.email}</strong> não está associada a um cadastro de aluno. Abra o link de convite
        enviado pelo seu personal para concluir o cadastro.
      </p>
      <Button variant="outline-secondary" className="w-100" onClick={() => void logout()}>Sair</Button>
    </AuthLayout>
  );
}
