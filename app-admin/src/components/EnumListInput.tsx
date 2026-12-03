import { useState } from 'react';
import { Badge, Button, CloseButton, Form, InputGroup } from 'react-bootstrap';
import type { CatalogItem } from '../models/exercise';
import { labelOf } from '../utils/labels';
import { ENUM_VALUE } from '../utils/validation';

interface Props {
  label: string;
  values: string[];
  options: CatalogItem[];
  onChange: (values: string[]) => void;
  error?: string;
}

/**
 * Lista de valores categóricos. Com catálogo carregado, os valores são escolhidos nele (o valor
 * gravado é o ID, ex.: "GLUTEOS"); sem catálogo, aceita digitação no formato de enum.
 */
export function EnumListInput({ label, values, options, onChange, error }: Props) {
  const [selected, setSelected] = useState('');
  const [typingError, setTypingError] = useState('');
  // Itens inativos não são oferecidos, mas continuam com nome legível onde já estão em uso.
  const available = options.filter((option) => option.active !== false && !values.includes(option.id));

  const add = () => {
    const value = selected.trim();
    if (!value) return;
    if (!ENUM_VALUE.test(value)) {
      setTypingError('Use MAIÚSCULAS, sem acentos, com underscore (ex.: POSTERIOR_DE_COXA).');
      return;
    }
    if (!values.includes(value)) onChange([...values, value]);
    setSelected('');
    setTypingError('');
  };

  return (
    <Form.Group className="mb-3">
      <Form.Label>{label}</Form.Label>
      <InputGroup hasValidation>
        {options.length > 0 ? (
          <Form.Select value={selected} onChange={(e) => setSelected(e.target.value)} isInvalid={Boolean(error)}>
            <option value="">Selecione…</option>
            {available.map((option) => (
              <option key={option.id} value={option.id}>{option.name}</option>
            ))}
          </Form.Select>
        ) : (
          <Form.Control
            value={selected}
            placeholder="EX.: POSTERIOR_DE_COXA"
            onChange={(e) => setSelected(e.target.value.toUpperCase())}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
            isInvalid={Boolean(error || typingError)}
          />
        )}
        <Button variant="outline-primary" onClick={add} disabled={!selected}>Adicionar</Button>
        <Form.Control.Feedback type="invalid">{typingError || error}</Form.Control.Feedback>
      </InputGroup>
      <div className="d-flex flex-wrap gap-2 mt-2">
        {values.map((value) => (
          <Badge key={value} bg="secondary" className="d-flex align-items-center gap-1 fw-normal fs-6">
            <span title={value}>{labelOf(options, value)}</span>
            <CloseButton variant="white" aria-label={`Remover ${value}`}
              onClick={() => onChange(values.filter((v) => v !== value))} />
          </Badge>
        ))}
        {values.length === 0 && <small className="text-muted">Nenhum item.</small>}
      </div>
    </Form.Group>
  );
}
