import type { ReactNode } from 'react';
import { Badge, Button, Col, Modal, Row } from 'react-bootstrap';
import type { CatalogItem, Catalogs, Exercise } from '../models/exercise';
import { labelOf } from '../utils/labels';
import { GifPreview } from './GifPreview';

interface Props {
  exercise: Exercise | null;
  catalogs: Catalogs;
  onClose: () => void;
  onEdit: (exercise: Exercise) => void;
}

function Values({ ids, items }: { ids: string[]; items: CatalogItem[] }) {
  if (!ids.length) return <span className="text-muted">—</span>;
  return (
    <div className="d-flex flex-wrap gap-1">
      {ids.map((id) => <Badge key={id} bg="secondary" className="fw-normal" title={id}>{labelOf(items, id)}</Badge>)}
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mb-3">
      <div className="text-muted small">{label}</div>
      <div>{children}</div>
    </div>
  );
}

export function ExerciseViewModal({ exercise, catalogs, onClose, onEdit }: Props) {
  return (
    <Modal show={exercise !== null} onHide={onClose} size="lg" scrollable>
      {exercise && (
        <>
          <Modal.Header closeButton>
            <Modal.Title>{exercise.name}</Modal.Title>
          </Modal.Header>
          <Modal.Body>
            <Row>
              <Col md={5} className="mb-3 text-center">
                <GifPreview url={exercise.gifUrl} alt={exercise.name} size={240} />
                <div className="small mt-2 text-break"><a href={exercise.gifUrl} target="_blank" rel="noreferrer">{exercise.gifUrl}</a></div>
              </Col>
              <Col md={7}>
                <Field label="ID"><code>{exercise.id}</code></Field>
                <Field label="Nome original">{exercise.originalName || '—'}</Field>
                <Field label="Músculos primários"><Values ids={exercise.muscles?.primary ?? []} items={catalogs.muscles} /></Field>
                <Field label="Músculos secundários"><Values ids={exercise.muscles?.secondary ?? []} items={catalogs.muscles} /></Field>
                <Field label="Partes do corpo"><Values ids={exercise.bodyParts ?? []} items={catalogs.bodyParts} /></Field>
                <Field label="Equipamentos"><Values ids={exercise.equipment ?? []} items={catalogs.equipment} /></Field>
              </Col>
            </Row>
            <Field label="Instruções">
              <ol className="mb-0 ps-3">
                {(exercise.instructions ?? []).map((step, index) => <li key={index}>{step}</li>)}
              </ol>
            </Field>
            <Field label="Tradução">
              <div>Idioma: {exercise.translations?.language || '—'}</div>
              <div>
                Concluída:{' '}
                {exercise.translations?.translated
                  ? <Badge bg="success">Sim</Badge>
                  : <Badge bg="warning" text="dark">Não</Badge>}
              </div>
              <div>
                Revisão manual:{' '}
                {exercise.translations?.needsManualReview
                  ? <Badge bg="warning" text="dark">Necessária</Badge>
                  : <Badge bg="success">Não necessária</Badge>}
              </div>
              <div>
                Pendências:{' '}
                {exercise.translations?.pending?.length ? exercise.translations.pending.join(', ') : 'nenhuma'}
              </div>
            </Field>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="secondary" onClick={onClose}>Fechar</Button>
            <Button variant="primary" onClick={() => onEdit(exercise)}>Editar</Button>
          </Modal.Footer>
        </>
      )}
    </Modal>
  );
}
