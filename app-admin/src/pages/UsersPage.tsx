import { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, ButtonGroup, Card, Col, Form, Row, Spinner, Table } from 'react-bootstrap';
import { UserFormModal } from '../components/UserFormModal';
import { UserViewModal } from '../components/UserViewModal';
import { type AppUser, ROLE_LABELS, type UserInput, type UserRole } from '../models/user';
import { listUsers, setUserActive } from '../services/userService';
import { errorMessage } from '../utils/labels';

interface Feedback {
  variant: 'success' | 'danger';
  message: string;
}

export function UsersPage() {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'' | UserRole>('');
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [viewing, setViewing] = useState<AppUser | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [editing, setEditing] = useState<AppUser | null>(null);
  const [toggling, setToggling] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      setUsers(await listUsers());
    } catch (error) {
      setFeedback({ variant: 'danger', message: `Erro ao carregar usuários: ${errorMessage(error)}` });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const term = search.trim().toLocaleLowerCase('pt-BR');
  const visible = users.filter((user) => (!roleFilter || user.roles.includes(roleFilter))
    && (!term || user.name.toLocaleLowerCase('pt-BR').includes(term) || user.email.includes(term)));

  const openForm = (user: AppUser | null) => {
    setViewing(null);
    setEditing(user);
    setFormKey((key) => key + 1);
    setFormOpen(true);
  };

  const handleSaved = async (input: UserInput, created: boolean) => {
    setFormOpen(false);
    setFeedback({ variant: 'success', message: `Usuário "${input.name.trim()}" ${created ? 'cadastrado' : 'atualizado'}.` });
    await reload();
  };

  const toggleActive = async (user: AppUser) => {
    setToggling(user.id);
    try {
      await setUserActive(user, !user.active);
      setFeedback({ variant: 'success', message: `Usuário "${user.name}" ${user.active ? 'desativado' : 'ativado'}.` });
      await reload();
    } catch (error) {
      setFeedback({ variant: 'danger', message: `Erro ao alterar "${user.name}": ${errorMessage(error)}` });
    } finally {
      setToggling(null);
    }
  };

  return (
    <>
      {feedback && (
        <Alert variant={feedback.variant} dismissible onClose={() => setFeedback(null)}>{feedback.message}</Alert>
      )}
      <Card>
        <Card.Body>
          <Row className="g-2 align-items-end mb-3">
            <Col md={5}>
              <Form.Label htmlFor="user-search">Pesquisar</Form.Label>
              <Form.Control id="user-search" placeholder="Nome ou e-mail" value={search}
                onChange={(e) => setSearch(e.target.value)} />
            </Col>
            <Col md={3}>
              <Form.Label htmlFor="user-role">Papel</Form.Label>
              <Form.Select id="user-role" value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as '' | UserRole)}>
                <option value="">Todos</option>
                <option value="PERSONAL">{ROLE_LABELS.PERSONAL}</option>
                <option value="STUDENT">{ROLE_LABELS.STUDENT}</option>
              </Form.Select>
            </Col>
            <Col md={4} className="text-md-end">
              <Button onClick={() => openForm(null)}>+ Adicionar usuário</Button>
            </Col>
          </Row>

          <Table responsive hover className="align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Nome</th>
                <th>E-mail</th>
                <th>Papéis</th>
                <th>Código do personal</th>
                <th>Situação</th>
                <th className="text-end">Ações</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((user) => (
                <tr key={user.id}>
                  <td className="fw-semibold">{user.name}</td>
                  <td>{user.email}</td>
                  <td>
                    <div className="d-flex gap-1 flex-wrap">
                      {user.roles.map((role) => (
                        <Badge key={role} bg={user.personalCode ? 'info' : 'secondary'} className="fw-normal">{ROLE_LABELS[role] ?? role}</Badge>
                      ))}
                    </div>
                  </td>
                  <td>{user.personalCode ? <code>{user.personalCode}</code> : '—'}</td>
                  <td>{user.active ? <Badge bg="success">Ativo</Badge> : <Badge bg="secondary">Inativo</Badge>}</td>
                  <td className="text-end text-nowrap">
                    <ButtonGroup size="sm">
                      <Button variant="outline-secondary" onClick={() => setViewing(user)}>Ver</Button>
                      <Button variant="outline-primary" onClick={() => openForm(user)}>Editar</Button>
                      <Button variant={user.active ? 'outline-danger' : 'outline-success'}
                        onClick={() => toggleActive(user)} disabled={toggling !== null}>
                        {toggling === user.id && <Spinner size="sm" className="me-1" />}
                        {user.active ? 'Desativar' : 'Ativar'}
                      </Button>
                    </ButtonGroup>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          {loading && <div className="text-center my-3"><Spinner /></div>}
          {!loading && visible.length === 0 && <p className="text-center text-muted my-4">Nenhum usuário encontrado.</p>}
          <small className="text-muted d-block mt-3">{visible.length} de {users.length} usuário(s)</small>
        </Card.Body>
      </Card>

      <UserViewModal user={viewing} onClose={() => setViewing(null)} onEdit={openForm} />
      <UserFormModal key={formKey} show={formOpen} user={editing}
        onClose={() => setFormOpen(false)} onSaved={handleSaved} />
    </>
  );
}
