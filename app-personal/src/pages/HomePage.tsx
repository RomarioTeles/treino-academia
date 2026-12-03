import { Card } from 'react-bootstrap';
import { useAuth } from '../context/authContext';
export function HomePage() {
  const { profile } = useAuth();
  return (
    <Card>
      <Card.Body>
        <h1 className="h4">Olá, {profile?.name}!</h1>
        <p className="text-muted mb-0">Seu cadastro de personal está ativo. Novas funcionalidades chegarão em breve.</p>
      </Card.Body>
    </Card>
  );
}
