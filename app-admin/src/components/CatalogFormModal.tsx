import { type FormEvent, useState } from 'react';
import { Alert, Button, Form, Modal, Spinner } from 'react-bootstrap';
import { CATALOG_LABELS, type CatalogItem, type CatalogName } from '../models/exercise';
import { createCatalogItem, updateCatalogItem } from '../services/catalogService';
import { DuplicateIdError } from '../services/exerciseService';
import { errorMessage } from '../utils/labels';
import { type FormErrors, toEnumValue, validateCatalogItem } from '../utils/validation';

/** O estado é iniciado a partir das props: o pai troca a `key` a cada abertura. */
interface Props {
  show: boolean;
  catalog: CatalogName;
  /** Item em edição; `null` para cadastro. */
  item: CatalogItem | null;
  onClose: () => void;
  onSaved: (item: CatalogItem, created: boolean) => void;
}

export function CatalogFormModal({ show, catalog, item, onClose, onSaved }: Props) {
  const editing = item !== null;
  const label = CATALOG_LABELS[catalog].singular;
  const [form, setForm] = useState<CatalogItem>(() => item ? { ...item, active: item.active !== false }
    : { id: '', name: '', active: true });
  /** No cadastro, o ID acompanha o nome até ser editado manualmente. */
  const [idTouched, setIdTouched] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);

  const changeName = (name: string) =>
    setForm((current) => ({ ...current, name, id: editing || idTouched ? current.id : toEnumValue(name) }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const validation = validateCatalogItem(form);
    setErrors(validation);
    setSaveError('');
    if (Object.keys(validation).length > 0) return;

    setSaving(true);
    try {
      if (editing) await updateCatalogItem(catalog, form);
      else await createCatalogItem(catalog, form);
      onSaved(form, !editing);
    } catch (error) {
      if (error instanceof DuplicateIdError) setErrors({ id: error.message });
      else setSaveError(errorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal show={show} onHide={saving ? undefined : onClose} backdrop="static" centered>
      <Form noValidate onSubmit={submit}>
        <Modal.Header closeButton={!saving}>
          <Modal.Title>{editing ? `Editar ${label}` : `Novo ${label}`}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {saveError && <Alert variant="danger">{saveError}</Alert>}
          <Form.Group className="mb-3">
            <Form.Label>Nome</Form.Label>
            <Form.Control value={form.name} isInvalid={Boolean(errors.name)} autoFocus
              placeholder="Ex.: Posterior de coxa" onChange={(e) => changeName(e.target.value)} />
            <Form.Control.Feedback type="invalid">{errors.name}</Form.Control.Feedback>
          </Form.Group>
          <Form.Group className="mb-3">
            <Form.Label>ID</Form.Label>
            <Form.Control value={form.id} disabled={editing} isInvalid={Boolean(errors.id)}
              onChange={(e) => { setIdTouched(true); setForm({ ...form, id: e.target.value.toUpperCase() }); }} />
            <Form.Control.Feedback type="invalid">{errors.id}</Form.Control.Feedback>
            <Form.Text>
              {editing
                ? 'O ID não pode ser alterado: é o valor gravado nos exercícios.'
                : 'Gerado a partir do nome (MAIÚSCULAS, sem acentos, com underscore). É o valor gravado nos exercícios.'}
            </Form.Text>
          </Form.Group>
          <Form.Check type="switch" id="catalog-active" label="Ativo (disponível para novos cadastros)"
            checked={form.active !== false} onChange={(e) => setForm({ ...form, active: e.target.checked })} />
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={onClose} disabled={saving}>Cancelar</Button>
          <Button type="submit" variant="primary" disabled={saving}>
            {saving && <Spinner size="sm" className="me-2" />}{editing ? 'Salvar alterações' : 'Cadastrar'}
          </Button>
        </Modal.Footer>
      </Form>
    </Modal>
  );
}
