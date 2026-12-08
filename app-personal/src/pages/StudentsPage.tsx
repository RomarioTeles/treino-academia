import { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, Card, Col, Form, Modal, Row, Spinner, Table } from 'react-bootstrap';
import { InviteModal, type InviteState, formatDate } from '../components/InviteModal';
import { StudentFormModal } from '../components/StudentFormModal';
import type { InviteStatus, Student, StudentInvite } from '../models/student';
import {
  cancelInvite, createInvite, functionErrorMessage, listInvites, listMyStudents, unlinkStudent,
} from '../services/studentService';

const INVITE_BADGES: Record<InviteStatus, { bg: string; label: string }> = {
  PENDING: { bg: 'warning', label: 'Pendente' },
  USED: { bg: 'success', label: 'Aceito' },
  EXPIRED: { bg: 'secondary', label: 'Expirado' },
  CANCELED: { bg: 'secondary', label: 'Cancelado' },
};

interface Feedback {
  variant: 'success' | 'danger';
  message: string;
}

export function StudentsPage() {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [editing, setEditing] = useState<Student | null>(null);
  const [unlinking, setUnlinking] = useState<Student | null>(null);
  const [busy, setBusy] = useState(false);
  /** Convite mais recente de cada aluno. */
  const [invites, setInvites] = useState<Map<string, StudentInvite>>(new Map());
  const [invite, setInvite] = useState<(InviteState & { studentId: string }) | null>(null);
  const [canceling, setCanceling] = useState<string | null>(null);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const [loadedStudents, loadedInvites] = await Promise.all([listMyStudents(), listInvites()]);
      setStudents(loadedStudents);
      const latest = new Map<string, StudentInvite>();
      loadedInvites.forEach((i) => { if (!latest.has(i.studentId)) latest.set(i.studentId, i); });
      setInvites(latest);
    } catch (e) {
      setFeedback({ variant: 'danger', message: `Erro ao carregar alunos: ${functionErrorMessage(e)}` });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const term = search.trim().toLocaleLowerCase('pt-BR');
  const visible = term
    ? students.filter((s) => s.name.toLocaleLowerCase('pt-BR').includes(term) || s.email.includes(term))
    : students;

  const openForm = (student: Student | null) => {
    setEditing(student);
    setFormKey((k) => k + 1);
    setFormOpen(true);
  };

  /** Gera (ou reaproveita) o convite e exibe o link; a falha não desfaz o cadastro. */
  const sendInvite = async (student: { id: string; name: string }, intro?: string) => {
    setInvite({ studentId: student.id, studentName: student.name, intro, loading: true, result: null, error: '' });
    try {
      const result = await createInvite(student.id);
      setInvite({ studentId: student.id, studentName: student.name, intro, loading: false, result, error: '' });
    } catch (e) {
      setInvite({ studentId: student.id, studentName: student.name, intro, loading: false, result: null, error: functionErrorMessage(e) });
    }
    await reload();
  };

  const handleSaved = async (message: string, registered?: { id: string; name: string }) => {
    setFormOpen(false);
    if (registered) {
      await sendInvite(registered, message);
      return;
    }
    setFeedback({ variant: 'success', message });
    await reload();
  };

  const handleCancelInvite = async (student: Student, pending: StudentInvite) => {
    setCanceling(pending.id);
    try {
      await cancelInvite(pending.id);
      setFeedback({ variant: 'success', message: `Convite de "${student.name}" cancelado.` });
      await reload();
    } catch (e) {
      setFeedback({ variant: 'danger', message: `Erro ao cancelar o convite de "${student.name}": ${functionErrorMessage(e)}` });
    } finally {
      setCanceling(null);
    }
  };

  const confirmUnlink = async () => {
    if (!unlinking) return;
    setBusy(true);
    try {
      await unlinkStudent(unlinking.id);
      setFeedback({ variant: 'success', message: `"${unlinking.name}" foi desvinculado.` });
      setUnlinking(null);
      await reload();
    } catch (e) {
      setFeedback({ variant: 'danger', message: `Erro ao desvincular "${unlinking.name}": ${functionErrorMessage(e)}` });
      setUnlinking(null);
    } finally {
      setBusy(false);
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
            <Col md={6}>
              <Form.Label htmlFor="student-search">Pesquisar</Form.Label>
              <Form.Control id="student-search" placeholder="Nome ou e-mail" value={search}
                onChange={(e) => setSearch(e.target.value)} />
            </Col>
            <Col md={6} className="text-md-end">
              <Button variant='warning' onClick={() => openForm(null)}>Novo aluno</Button>
            </Col>
          </Row>

          <Table responsive hover className="align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Nome</th>
                <th>E-mail</th>
                <th>Aluno</th>
                <th>Vínculo</th>
                <th>Convite</th>
                <th className="text-end">Ações</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((student) => {
                const last = invites.get(student.id);
                const pending = last?.status === 'PENDING' ? last : undefined;
                return (
                <tr key={student.id}>
                  <td className="fw-semibold">{student.name}</td>
                  <td>{student.email}</td>
                  <td>{student.active ? <Badge bg="success">Ativo</Badge> : <Badge bg="secondary">Inativo</Badge>}</td>
                  <td>{student.linkActive ? <Badge bg="success">Ativo</Badge> : <Badge bg="secondary">Inativo</Badge>}</td>
                  <td>
                    {student.hasAccount ? <Badge bg="success">Conta ativa</Badge> : last ? (
                      <>
                        <Badge bg={INVITE_BADGES[last.status].bg} text={last.status === 'PENDING' ? 'dark' : undefined}>
                          {INVITE_BADGES[last.status].label}
                        </Badge>
                        {pending && <div><small className="text-muted">até {formatDate(pending.expiresAt)}</small></div>}
                      </>
                    ) : <span className="text-muted">—</span>}
                  </td>
                  <td className="text-end text-nowrap">
                      {!student.hasAccount && (
                        <Button size='sm' className='me-1' variant="outline-dark" onClick={() => void sendInvite(student)} disabled={invite?.loading}>
                          {pending ? 'Ver convite' : 'Enviar convite'}
                        </Button>
                      )}
                      {pending && (
                        <Button size='sm' className='me-1' variant="outline-dark" onClick={() => void handleCancelInvite(student, pending)}
                          disabled={canceling !== null}>
                          {canceling === pending.id && <Spinner size="sm" className="me-1" />}Cancelar convite
                        </Button>
                      )}
                      <Button size='sm' className='me-1' variant="outline-dark" onClick={() => openForm(student)} disabled={!student.editable}
                        title={student.editable ? undefined : 'O nome é gerenciado pela própria pessoa ou pelo administrador.'}>
                        Editar
                      </Button>
                      <Button size='sm' className='me-1' variant="outline-danger" onClick={() => setUnlinking(student)}>Desvincular</Button>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </Table>
          {loading && <div className="text-center my-3"><Spinner /></div>}
          {!loading && visible.length === 0 && <p className="text-center text-muted my-4">Nenhum aluno encontrado.</p>}
          <small className="text-muted d-block mt-3">{visible.length} de {students.length} aluno(s)</small>
        </Card.Body>
      </Card>

      <StudentFormModal key={formKey} show={formOpen} student={editing}
        onClose={() => setFormOpen(false)} onSaved={handleSaved} />

      <InviteModal state={invite}
        onRetry={() => invite && void sendInvite({ id: invite.studentId, name: invite.studentName }, invite.intro)}
        onClose={() => setInvite(null)} />

      <Modal show={unlinking !== null} onHide={busy ? undefined : () => setUnlinking(null)} centered>
        <Modal.Header closeButton={!busy}>
          <Modal.Title>Desvincular aluno</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          Desvincular <strong>{unlinking?.name}</strong> ({unlinking?.email})? O cadastro do aluno é mantido e você
          pode vinculá-lo novamente depois.
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setUnlinking(null)} disabled={busy}>Cancelar</Button>
          <Button variant="danger" onClick={confirmUnlink} disabled={busy}>
            {busy && <Spinner size="sm" className="me-2" />}Desvincular
          </Button>
        </Modal.Footer>
      </Modal>
    </>
  );
}
