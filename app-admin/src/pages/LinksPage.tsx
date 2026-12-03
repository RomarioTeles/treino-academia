import { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, Card, Col, Form, Row, Spinner, Table } from 'react-bootstrap';
import { LinkFormModal } from '../components/LinkFormModal';
import type { AppUser, PersonalStudent } from '../models/user';
import { listLinks, setLinkActive } from '../services/linkService';
import { listUsers } from '../services/userService';
import { errorMessage } from '../utils/labels';

interface Feedback {
  variant: 'success' | 'danger';
  message: string;
}

type StatusFilter = '' | 'active' | 'inactive';

function Person({ user, fallbackId }: { user?: AppUser; fallbackId: string }) {
  if (!user) return <span className="text-muted">Usuário removido <code>{fallbackId}</code></span>;
  return (
    <>
      <div className="fw-semibold">{user.name}{!user.active && <Badge bg="secondary" className="ms-2 fw-normal">inativo</Badge>}</div>
      <small className="text-muted">{user.email}</small>
    </>
  );
}

/** Vínculos personal ↔ aluno. Os dados dos usuários vêm de `users` (não são copiados no vínculo). */
export function LinksPage() {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [links, setLinks] = useState<PersonalStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [personalFilter, setPersonalFilter] = useState('');
  const [studentFilter, setStudentFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('active');
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [toggling, setToggling] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const [loadedUsers, loadedLinks] = await Promise.all([listUsers(), listLinks()]);
      setUsers(loadedUsers);
      setLinks(loadedLinks);
    } catch (error) {
      setFeedback({ variant: 'danger', message: `Erro ao carregar vínculos: ${errorMessage(error)}` });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const byId = new Map(users.map((u) => [u.id, u]));
  const personals = users.filter((u) => u.roles.includes('PERSONAL'));
  const students = users.filter((u) => u.roles.includes('STUDENT'));
  const term = search.trim().toLocaleLowerCase('pt-BR');
  const matches = (user?: AppUser) => Boolean(user)
    && (user!.name.toLocaleLowerCase('pt-BR').includes(term) || user!.email.includes(term));

  const visible = links
    .filter((l) => !personalFilter || l.personalId === personalFilter)
    .filter((l) => !studentFilter || l.studentId === studentFilter)
    .filter((l) => !statusFilter || (statusFilter === 'active') === l.active)
    .filter((l) => !term || matches(byId.get(l.personalId)) || matches(byId.get(l.studentId)))
    .sort((a, b) => (byId.get(a.personalId)?.name ?? '').localeCompare(byId.get(b.personalId)?.name ?? '', 'pt-BR')
      || (byId.get(a.studentId)?.name ?? '').localeCompare(byId.get(b.studentId)?.name ?? '', 'pt-BR'));

  const toggle = async (link: PersonalStudent) => {
    setToggling(link.id);
    const label = `${byId.get(link.personalId)?.name ?? link.personalId} → ${byId.get(link.studentId)?.name ?? link.studentId}`;
    try {
      await setLinkActive(link, !link.active);
      setFeedback({ variant: 'success', message: `Vínculo ${label} ${link.active ? 'desativado' : 'ativado'}.` });
      await reload();
    } catch (error) {
      setFeedback({ variant: 'danger', message: `Erro ao alterar o vínculo ${label}: ${errorMessage(error)}` });
    } finally {
      setToggling(null);
    }
  };

  const handleSaved = async (created: boolean, personal: AppUser, student: AppUser) => {
    setFormOpen(false);
    setFeedback({
      variant: 'success',
      message: `${student.name} ${created ? 'vinculado(a)' : 'vinculado(a) novamente'} ao personal ${personal.name}.`,
    });
    await reload();
  };

  const selectedPersonal = personalFilter ? byId.get(personalFilter) : undefined;
  const selectedStudent = studentFilter ? byId.get(studentFilter) : undefined;

  return (
    <>
      {feedback && (
        <Alert variant={feedback.variant} dismissible onClose={() => setFeedback(null)}>{feedback.message}</Alert>
      )}
      <Card>
        <Card.Body>
          <Row className="g-2 align-items-end mb-3">
            <Col lg={3} md={6}>
              <Form.Label htmlFor="link-search">Pesquisar</Form.Label>
              <Form.Control id="link-search" placeholder="Nome ou e-mail" value={search}
                onChange={(e) => setSearch(e.target.value)} />
            </Col>
            <Col lg={3} md={6}>
              <Form.Label htmlFor="link-personal-filter">Personal</Form.Label>
              <Form.Select id="link-personal-filter" value={personalFilter} onChange={(e) => setPersonalFilter(e.target.value)}>
                <option value="">Todos</option>
                {personals.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </Form.Select>
            </Col>
            <Col lg={2} md={6}>
              <Form.Label htmlFor="link-student-filter">Aluno</Form.Label>
              <Form.Select id="link-student-filter" value={studentFilter} onChange={(e) => setStudentFilter(e.target.value)}>
                <option value="">Todos</option>
                {students.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </Form.Select>
            </Col>
            <Col lg={2} md={6}>
              <Form.Label htmlFor="link-status">Situação</Form.Label>
              <Form.Select id="link-status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}>
                <option value="">Todos</option>
                <option value="active">Ativos</option>
                <option value="inactive">Inativos</option>
              </Form.Select>
            </Col>
            <Col lg={2} className="text-lg-end">
              <Button onClick={() => { setFormKey((k) => k + 1); setFormOpen(true); }}>+ Novo vínculo</Button>
            </Col>
          </Row>

          {(selectedPersonal || selectedStudent) && (
            <Alert variant="light" className="border py-2">
              {selectedPersonal && <div>Alunos de <strong>{selectedPersonal.name}</strong>: {visible.length}</div>}
              {selectedStudent && <div>Personals de <strong>{selectedStudent.name}</strong>: {visible.length}</div>}
            </Alert>
          )}

          <Table responsive hover className="align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Personal</th>
                <th>Aluno</th>
                <th>Situação</th>
                <th className="text-end">Ações</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((link) => (
                <tr key={link.id}>
                  <td><Person user={byId.get(link.personalId)} fallbackId={link.personalId} /></td>
                  <td><Person user={byId.get(link.studentId)} fallbackId={link.studentId} /></td>
                  <td>{link.active ? <Badge bg="success">Ativo</Badge> : <Badge bg="secondary">Inativo</Badge>}</td>
                  <td className="text-end text-nowrap">
                    <Button size="sm" variant={link.active ? 'outline-danger' : 'outline-success'}
                      onClick={() => toggle(link)} disabled={toggling !== null}>
                      {toggling === link.id && <Spinner size="sm" className="me-1" />}
                      {link.active ? 'Desativar' : 'Ativar'}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          {loading && <div className="text-center my-3"><Spinner /></div>}
          {!loading && visible.length === 0 && <p className="text-center text-muted my-4">Nenhum vínculo encontrado.</p>}
          <small className="text-muted d-block mt-3">{visible.length} de {links.length} vínculo(s)</small>
        </Card.Body>
      </Card>

      <LinkFormModal key={formKey} show={formOpen} users={users}
        initialPersonalId={personalFilter} initialStudentId={studentFilter}
        onClose={() => setFormOpen(false)} onSaved={handleSaved} />
    </>
  );
}
