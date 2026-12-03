import { useState } from 'react';
import { Alert, Badge, Button, ButtonGroup, Card, Col, Form, Row, Spinner, Table } from 'react-bootstrap';
import { CatalogFormModal } from '../components/CatalogFormModal';
import { DeleteConfirmModal } from '../components/DeleteConfirmModal';
import { CATALOG_LABELS, type CatalogItem, type CatalogName } from '../models/exercise';
import { countUsage, deleteCatalogItem } from '../services/catalogService';
import { errorMessage } from '../utils/labels';

interface Props {
  catalog: CatalogName;
  items: CatalogItem[];
  loading: boolean;
  /** Recarrega os catálogos após cadastro, edição ou exclusão. */
  onChanged: () => Promise<void>;
}

interface Feedback {
  variant: 'success' | 'danger';
  message: string;
}

/** CRUD de uma coleção auxiliar (dezenas de itens: filtragem e ordenação no navegador). */
export function CatalogPage({ catalog, items, loading, onChanged }: Props) {
  const labels = CATALOG_LABELS[catalog];
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [editing, setEditing] = useState<CatalogItem | null>(null);
  const [deleting, setDeleting] = useState<CatalogItem | null>(null);
  const [usage, setUsage] = useState<number | null>(null);
  const [checkingUsage, setCheckingUsage] = useState<string | null>(null);

  const term = search.trim().toLocaleLowerCase('pt-BR');
  const visible = term
    ? items.filter((item) => item.name.toLocaleLowerCase('pt-BR').includes(term) || item.id.toLowerCase().includes(term))
    : items;

  const openForm = (item: CatalogItem | null) => {
    setEditing(item);
    setFormKey((key) => key + 1);
    setFormOpen(true);
  };

  const handleSaved = async (item: CatalogItem, created: boolean) => {
    setFormOpen(false);
    setFeedback({ variant: 'success', message: `"${item.name}" (${item.id}) ${created ? 'cadastrado' : 'atualizado'}.` });
    await onChanged();
  };

  /** Antes de abrir a confirmação, verifica se algum exercício usa o valor. */
  const askDelete = async (item: CatalogItem) => {
    setCheckingUsage(item.id);
    try {
      setUsage(await countUsage(catalog, item.id));
      setDeleting(item);
    } catch (error) {
      setFeedback({ variant: 'danger', message: `Não foi possível verificar o uso de "${item.name}": ${errorMessage(error)}` });
    } finally {
      setCheckingUsage(null);
    }
  };

  const handleDelete = async (item: CatalogItem) => {
    try {
      await deleteCatalogItem(catalog, item.id);
      setFeedback({ variant: 'success', message: `"${item.name}" (${item.id}) excluído.` });
      await onChanged();
    } catch (error) {
      setFeedback({ variant: 'danger', message: `Erro ao excluir "${item.name}": ${errorMessage(error)}` });
    } finally {
      setDeleting(null);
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
              <Form.Label htmlFor="catalog-search">Pesquisar</Form.Label>
              <Form.Control id="catalog-search" placeholder="Nome ou ID" value={search}
                onChange={(e) => setSearch(e.target.value)} />
            </Col>
            <Col md={6} className="text-md-end">
              <Button onClick={() => openForm(null)}>+ Adicionar {labels.singular}</Button>
            </Col>
          </Row>

          <Table responsive hover className="align-middle mb-0">
            <thead className="table-light">
              <tr>
                <th>Nome</th>
                <th>ID</th>
                <th>Situação</th>
                <th className="text-end">Ações</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((item) => (
                <tr key={item.id}>
                  <td className="fw-semibold">{item.name}</td>
                  <td><code>{item.id}</code></td>
                  <td>{item.active !== false ? <Badge bg="success">Ativo</Badge> : <Badge bg="secondary">Inativo</Badge>}</td>
                  <td className="text-end text-nowrap">
                    <ButtonGroup size="sm">
                      <Button variant="outline-primary" onClick={() => openForm(item)}>Editar</Button>
                      <Button variant="outline-danger" onClick={() => askDelete(item)} disabled={checkingUsage !== null}>
                        {checkingUsage === item.id && <Spinner size="sm" className="me-1" />}Excluir
                      </Button>
                    </ButtonGroup>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
          {loading && <div className="text-center my-3"><Spinner /></div>}
          {!loading && visible.length === 0 && <p className="text-center text-muted my-4">Nenhum item encontrado.</p>}
          <small className="text-muted d-block mt-3">{items.length} {labels.plural.toLowerCase()}</small>
        </Card.Body>
      </Card>

      <CatalogFormModal key={formKey} show={formOpen} catalog={catalog} item={editing}
        onClose={() => setFormOpen(false)} onSaved={handleSaved} />
      <DeleteConfirmModal
        target={deleting}
        title={`Excluir ${labels.singular}`}
        blockedReason={usage ? (
          <>Usado em {usage} exercício(s): não pode ser excluído. Para deixar de oferecê-lo em novos cadastros,
            edite e desmarque <strong>Ativo</strong>.</>
        ) : undefined}
        warning="Nenhum exercício usa este valor. A exclusão é definitiva; se ele ainda estiver nos arquivos do importador, a próxima importação o recriará."
        onCancel={() => setDeleting(null)}
        onConfirm={handleDelete}
      />
    </>
  );
}
