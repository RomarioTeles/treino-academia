import { useState } from 'react';
import { Alert, Button, Spinner } from 'react-bootstrap';
import { AuthLayout } from '../components/AuthLayout';
import { useAuth } from '../context/authContext';
import { authErrorMessage, logout, resendVerification } from '../services/authService';
/** Bloqueia o acesso até a confirmação do e-mail; ao confirmar, o convite guardado é consumido. */
export function VerifyEmailPage() {
  const { user, refresh } = useAuth();
  const [info, setInfo] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const act = async (action: () => Promise<void>, done: string) => {
    setError('');
    setInfo('');
    setBusy(true);
    try {
      await action();
      setInfo(done);
    } catch (e) {
      setError(authErrorMessage(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <AuthLayout title="Confirme seu e-mail">
      <p>
        Enviamos um link de verificação para <strong>{user?.email}</strong>. Abra o e-mail, confirme o endereço e
        volte aqui para concluir o cadastro.
      </p>
      {error && <Alert variant="danger" className="py-2">{error}</Alert>}
      {info && <Alert variant="info" className="py-2">{info}</Alert>}
      <div className="d-grid gap-2">
        <Button disabled={busy} onClick={() => void act(refresh, 'Ainda não identificamos a confirmação do e-mail.')}>
          {busy && <Spinner size="sm" className="me-2" />}Já confirmei
        </Button>
        <Button variant="outline-warning" disabled={busy || !user}
          onClick={() => user && void act(() => resendVerification(user), 'E-mail de verificação reenviado.')}>
          Reenviar e-mail
        </Button>
        <Button variant="link" disabled={busy} onClick={() => void logout()}>Sair</Button>
      </div>
    </AuthLayout>
  );
}
