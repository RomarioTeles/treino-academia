import { Badge, Card } from 'react-bootstrap';
import { useAuth } from '../context/authContext';
/** Dados do cadastro em `users`, somente leitura. */
export function ProfilePage() {
  const { profile } = useAuth();
  if (!profile) return null;
  return (
    <Card style={{ maxWidth: 520 }}>
      <Card.Body>
        <h1 className="h4 mb-3">Perfil</h1>
        <dl className="row mb-0">
          <dt className="col-sm-4">Nome</dt>
          <dd className="col-sm-8">{profile.name}</dd>
          <dt className="col-sm-4">E-mail</dt>
          <dd className="col-sm-8">{profile.email}</dd>
          <dt className="col-sm-4">Situação</dt>
          <dd className="col-sm-8 mb-0">
            {profile.active ? <Badge bg="success">Ativa</Badge> : <Badge bg="secondary">Inativa</Badge>}
          </dd>
        </dl>
      </Card.Body>
    </Card>
  );
}
