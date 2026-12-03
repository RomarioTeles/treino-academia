import type { ReactNode } from 'react';
import { Card, Container } from 'react-bootstrap';
import { usingEmulator } from '../config/firebase';
/** Cartão centralizado das telas de autenticação. */
export function AuthLayout({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <Container className="d-flex justify-content-center align-items-center py-4" style={{ minHeight: '100vh' }}>
      <Card style={{ width: '100%', maxWidth: 420 }}>
        <Card.Body className="p-4">
          <p className="text-muted small mb-1">
            Academia · Personal{usingEmulator && <> <strong>(Firebase Emulator)</strong></>}
          </p>
          <h1 className="h4 mb-1">{title}</h1>
          {subtitle && <p className="text-muted small">{subtitle}</p>}
          <div className="mt-3">{children}</div>
        </Card.Body>
      </Card>
    </Container>
  );
}
