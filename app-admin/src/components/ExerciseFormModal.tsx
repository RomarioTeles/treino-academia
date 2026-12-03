import { type FormEvent, useState } from 'react';
import { Alert, Button, Col, Form, Modal, Row, Spinner } from 'react-bootstrap';
import type { Catalogs, Exercise } from '../models/exercise';
import { DuplicateIdError, createExercise, updateExercise } from '../services/exerciseService';
import { errorMessage } from '../utils/labels';
import { type FormErrors, isValidHttpUrl, validateExercise } from '../utils/validation';
import { EnumListInput } from './EnumListInput';
import { GifPreview } from './GifPreview';
import { TextListInput } from './TextListInput';

/** O estado é iniciado a partir das props: o pai troca a `key` a cada abertura. */
interface Props {
  show: boolean;
  /** Exercício em edição; `null` para cadastro. */
  exercise: Exercise | null;
  catalogs: Catalogs;
  onClose: () => void;
  onSaved: (exercise: Exercise, created: boolean) => void;
}

const EMPTY: Exercise = {
  id: '',
  name: '',
  originalName: '',
  gifUrl: '',
  muscles: { primary: [], secondary: [] },
  bodyParts: [],
  equipment: [],
  instructions: [''],
  translations: { language: 'pt-BR', translated: true, pending: [], needsManualReview: false },
};

/** Cópia completa para edição, tolerando documentos com campos ausentes. */
function toForm(exercise: Exercise | null): Exercise {
  if (!exercise) return structuredClone(EMPTY);
  return {
    ...exercise,
    originalName: exercise.originalName ?? '',
    muscles: { primary: [...(exercise.muscles?.primary ?? [])], secondary: [...(exercise.muscles?.secondary ?? [])] },
    bodyParts: [...(exercise.bodyParts ?? [])],
    equipment: [...(exercise.equipment ?? [])],
    instructions: [...(exercise.instructions ?? [])],
    translations: {
      language: exercise.translations?.language ?? '',
      translated: exercise.translations?.translated ?? false,
      pending: [...(exercise.translations?.pending ?? [])],
      needsManualReview: exercise.translations?.needsManualReview ?? false,
    },
  };
}

export function ExerciseFormModal({ show, exercise, catalogs, onClose, onSaved }: Props) {
  const editing = exercise !== null;
  const [form, setForm] = useState<Exercise>(() => toForm(exercise));
  const [errors, setErrors] = useState<FormErrors>({});
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);

  const patch = (changes: Partial<Exercise>) => setForm((current) => ({ ...current, ...changes }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const validation = validateExercise(form);
    setErrors(validation);
    setSaveError('');
    if (Object.keys(validation).length > 0) return;

    setSaving(true);
    try {
      if (editing) {
        await updateExercise(form);
      } else {
        await createExercise(form);
      }
      onSaved(form, !editing);
    } catch (error) {
      if (error instanceof DuplicateIdError) {
        setErrors({ id: error.message });
      } else {
        setSaveError(errorMessage(error));
      }
    } finally {
      setSaving(false);
    }
  };

  const gifUrl = form.gifUrl.trim();

  return (
    <Modal show={show} onHide={saving ? undefined : onClose} size="xl" fullscreen="lg-down" backdrop="static" scrollable>
      <Form noValidate onSubmit={submit} className="d-flex flex-column h-100 overflow-hidden">
        <Modal.Header closeButton={!saving}>
          <Modal.Title>{editing ? 'Editar exercício' : 'Novo exercício'}</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {saveError && <Alert variant="danger">{saveError}</Alert>}
          {Object.keys(errors).length > 0 && (
            <Alert variant="warning" className="py-2">Corrija os campos destacados.</Alert>
          )}

          <Row>
            <Col lg={8}>
              <Row>
                <Form.Group as={Col} md={4} className="mb-3">
                  <Form.Label>ID</Form.Label>
                  <Form.Control value={form.id} disabled={editing} isInvalid={Boolean(errors.id)}
                    onChange={(e) => patch({ id: e.target.value })} />
                  <Form.Control.Feedback type="invalid">{errors.id}</Form.Control.Feedback>
                  {editing && <Form.Text>O ID não pode ser alterado.</Form.Text>}
                </Form.Group>
                <Form.Group as={Col} md={8} className="mb-3">
                  <Form.Label>Nome</Form.Label>
                  <Form.Control value={form.name} isInvalid={Boolean(errors.name)}
                    onChange={(e) => patch({ name: e.target.value })} />
                  <Form.Control.Feedback type="invalid">{errors.name}</Form.Control.Feedback>
                </Form.Group>
              </Row>
              <Form.Group className="mb-3">
                <Form.Label>Nome original</Form.Label>
                <Form.Control value={form.originalName ?? ''} onChange={(e) => patch({ originalName: e.target.value })} />
              </Form.Group>
              <Form.Group className="mb-3">
                <Form.Label>URL do GIF</Form.Label>
                <Form.Control type="url" value={form.gifUrl} isInvalid={Boolean(errors.gifUrl)}
                  placeholder="https://…" onChange={(e) => patch({ gifUrl: e.target.value })} />
                <Form.Control.Feedback type="invalid">{errors.gifUrl}</Form.Control.Feedback>
              </Form.Group>
            </Col>
            <Col lg={4} className="mb-3 d-flex flex-column align-items-center">
              <Form.Label className="align-self-start">Prévia</Form.Label>
              <GifPreview url={isValidHttpUrl(gifUrl) ? gifUrl : ''} alt="Prévia do GIF" size={200} />
            </Col>
          </Row>

          <Row>
            <Col md={6}>
              <EnumListInput label="Músculos primários" values={form.muscles.primary} options={catalogs.muscles}
                error={errors.primary}
                onChange={(primary) => patch({ muscles: { ...form.muscles, primary } })} />
            </Col>
            <Col md={6}>
              <EnumListInput label="Músculos secundários" values={form.muscles.secondary} options={catalogs.muscles}
                error={errors.secondary}
                onChange={(secondary) => patch({ muscles: { ...form.muscles, secondary } })} />
            </Col>
            <Col md={6}>
              <EnumListInput label="Partes do corpo" values={form.bodyParts} options={catalogs.bodyParts}
                error={errors.bodyParts} onChange={(bodyParts) => patch({ bodyParts })} />
            </Col>
            <Col md={6}>
              <EnumListInput label="Equipamentos" values={form.equipment} options={catalogs.equipment}
                error={errors.equipment} onChange={(equipment) => patch({ equipment })} />
            </Col>
          </Row>

          <TextListInput label="Instruções" values={form.instructions} multiline addLabel="Adicionar instrução"
            error={errors.instructions} onChange={(instructions) => patch({ instructions })} />

          <fieldset className="border rounded p-3">
            <legend className="fs-6 w-auto px-2 mb-0">Tradução</legend>
            <Row className="align-items-end">
              <Form.Group as={Col} md={4} className="mb-3">
                <Form.Label>Idioma</Form.Label>
                <Form.Control value={form.translations.language} isInvalid={Boolean(errors.language)}
                  onChange={(e) => patch({ translations: { ...form.translations, language: e.target.value } })} />
                <Form.Control.Feedback type="invalid">{errors.language}</Form.Control.Feedback>
              </Form.Group>
              <Form.Group as={Col} md={4} className="mb-3">
                <Form.Check type="switch" id="translated" label="Tradução concluída"
                  checked={form.translations.translated}
                  onChange={(e) => patch({ translations: { ...form.translations, translated: e.target.checked } })} />
              </Form.Group>
              <Form.Group as={Col} md={4} className="mb-3">
                <Form.Check type="switch" id="needs-manual-review" label="Precisa de revisão manual"
                  checked={form.translations.needsManualReview ?? false}
                  onChange={(e) => patch({
                    translations: { ...form.translations, needsManualReview: e.target.checked },
                  })} />
              </Form.Group>
            </Row>
            <TextListInput label="Traduções pendentes" values={form.translations.pending} addLabel="Adicionar pendência"
              error={errors.pending}
              onChange={(pending) => patch({ translations: { ...form.translations, pending } })} />
          </fieldset>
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
