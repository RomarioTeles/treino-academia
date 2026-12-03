import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Button, Container, Nav, Navbar, Spinner } from 'react-bootstrap';
import { usingEmulator } from './config/firebase';
import { CATALOG_LABELS, type CatalogName, type Catalogs } from './models/exercise';
import { CatalogPage } from './pages/CatalogPage';
import { ExercisesPage } from './pages/ExercisesPage';
import { LoginPage } from './pages/LoginPage';
import { LinksPage } from './pages/LinksPage';
import { UsersPage } from './pages/UsersPage';
import { type User, isAdmin, logout, watchAuth } from './services/authService';
import { loadCatalogs } from './services/catalogService';
import { errorMessage } from './utils/labels';

type PageId = 'exercises' | CatalogName | 'users' | 'links';
type Access = 'checking' | 'signed-out' | 'denied' | 'admin';

const EMPTY_CATALOGS: Catalogs = { muscles: [], bodyParts: [], equipment: [] };
const CATALOG_PAGES: CatalogName[] = ['muscles', 'bodyParts', 'equipment'];

function FullPage({ children }: { children: ReactNode }) {
  return (
    <Container className="d-flex flex-column justify-content-center align-items-center text-center" style={{ minHeight: '100vh' }}>
      {children}
    </Container>
  );
}

/** Controla o acesso: só administradores (documento `admins/{uid}`) veem o painel. */
export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [access, setAccess] = useState<Access>('checking');
  const [accessError, setAccessError] = useState('');

  useEffect(() => watchAuth(async (current) => {
    setUser(current);
    setAccessError('');
    if (!current) {
      setAccess('signed-out');
      return;
    }
    setAccess('checking');
    try {
      setAccess((await isAdmin(current)) ? 'admin' : 'denied');
    } catch (error) {
      setAccessError(errorMessage(error));
      setAccess('denied');
    }
  }), []);

  if (access === 'checking') {
    return <FullPage><Spinner /></FullPage>;
  }
  if (access === 'signed-out' || !user) {
    return <LoginPage />;
  }
  if (access === 'denied') {
    return (
      <FullPage>
        <h1 className="h4">Acesso não autorizado</h1>
        <p className="text-muted mb-1">A conta <strong>{user.email}</strong> não é administradora.</p>
        {accessError && <p className="text-danger small">{accessError}</p>}
        <p className="text-muted small">UID: <code>{user.uid}</code></p>
        <Button variant="outline-secondary" onClick={() => void logout()}>Sair</Button>
      </FullPage>
    );
  }
  return <AdminShell user={user} />;
}

function AdminShell({ user }: { user: User }) {
  const [page, setPage] = useState<PageId>('exercises');
  const [catalogs, setCatalogs] = useState<Catalogs>(EMPTY_CATALOGS);
  const [catalogsLoading, setCatalogsLoading] = useState(true);
  const [catalogsError, setCatalogsError] = useState('');

  /** Catálogos compartilhados: opções do formulário de exercícios e páginas de manutenção. */
  const reloadCatalogs = useCallback(async () => {
    setCatalogsLoading(true);
    try {
      setCatalogs(await loadCatalogs());
      setCatalogsError('');
    } catch (error) {
      setCatalogsError(errorMessage(error));
    } finally {
      setCatalogsLoading(false);
    }
  }, []);

  useEffect(() => {
    void reloadCatalogs();
  }, [reloadCatalogs]);

  return (
    <>
      <Navbar bg="dark" variant="dark" expand="md" className="mb-4">
        <Container fluid>
          <Navbar.Brand>Academia · Admin</Navbar.Brand>
          <Navbar.Toggle aria-controls="main-nav" />
          <Navbar.Collapse id="main-nav">
            <Nav activeKey={page} onSelect={(key) => key && setPage(key as PageId)} className="me-auto">
              <Nav.Link eventKey="exercises">Exercícios</Nav.Link>
              {CATALOG_PAGES.map((name) => (
                <Nav.Link key={name} eventKey={name}>{CATALOG_LABELS[name].plural}</Nav.Link>
              ))}
              <Nav.Link eventKey="users">Usuários</Nav.Link>
              <Nav.Link eventKey="links">Vínculos</Nav.Link>
            </Nav>
            <div className="d-flex align-items-center gap-3">
              {usingEmulator && <Badge bg="warning" text="dark">Firebase Emulator</Badge>}
              <span className="text-light small">{user.email}</span>
              <Button size="sm" variant="outline-light" onClick={() => void logout()}>Sair</Button>
            </div>
          </Navbar.Collapse>
        </Container>
      </Navbar>

      <Container fluid className="pb-4">
        {catalogsError && (
          <Alert variant="warning">
            Catálogos auxiliares não carregados ({catalogsError}). Os valores serão exibidos como IDs.
          </Alert>
        )}
        {page === 'exercises' && <ExercisesPage catalogs={catalogs} />}
        {page === 'users' && <UsersPage />}
        {page === 'links' && <LinksPage />}
        {page !== 'exercises' && page !== 'users' && page !== 'links' && (
          <CatalogPage key={page} catalog={page} items={catalogs[page]} loading={catalogsLoading}
            onChanged={reloadCatalogs} />
        )}
      </Container>
    </>
  );
}
