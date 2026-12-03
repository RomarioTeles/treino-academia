import { Button, Form, InputGroup } from 'react-bootstrap';

interface Props {
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
  addLabel?: string;
  multiline?: boolean;
  error?: string;
}

/** Lista de textos com inclusão, remoção e reordenação simples. */
export function TextListInput({ label, values, onChange, addLabel = 'Adicionar', multiline, error }: Props) {
  const update = (index: number, value: string) => onChange(values.map((v, i) => (i === index ? value : v)));
  const remove = (index: number) => onChange(values.filter((_, i) => i !== index));
  const move = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= values.length) return;
    const next = [...values];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  return (
    <Form.Group className="mb-3">
      <Form.Label>{label}</Form.Label>
      {values.map((value, index) => (
        <InputGroup className="mb-2" key={index}>
          <InputGroup.Text>{index + 1}</InputGroup.Text>
          {multiline ? (
            <Form.Control as="textarea" rows={2} value={value} isInvalid={Boolean(error) && !value.trim()}
              onChange={(e) => update(index, e.target.value)} />
          ) : (
            <Form.Control value={value} isInvalid={Boolean(error) && !value.trim()}
              onChange={(e) => update(index, e.target.value)} />
          )}
          <Button variant="outline-secondary" onClick={() => move(index, -1)} disabled={index === 0}
            aria-label="Mover para cima">↑</Button>
          <Button variant="outline-secondary" onClick={() => move(index, 1)} disabled={index === values.length - 1}
            aria-label="Mover para baixo">↓</Button>
          <Button variant="outline-danger" onClick={() => remove(index)} aria-label="Remover">×</Button>
        </InputGroup>
      ))}
      {error && <div className="text-danger small mb-2">{error}</div>}
      <Button size="sm" variant="outline-primary" onClick={() => onChange([...values, ''])}>{addLabel}</Button>
    </Form.Group>
  );
}
