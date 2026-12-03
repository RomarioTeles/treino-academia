import { useCallback, useEffect, useState } from 'react';
import { Alert, Badge, Container, Nav, Navbar } from 'react-bootstrap';
import { usingEmulator } from './config/firebase';
import { CATALOG_LABELS, type CatalogName, type Catalogs } from './models/exercise';
import { CatalogPage } from './pages/CatalogPage';
import { ExercisesPage } from './pages/ExercisesPage';
import { loadCatalogs } from './services/catalogService';
import { errorMessage } from './utils/labels';

type PageId = 'exercises' | CatalogName;

const EMPTY_CATALOGS: Catalogs = { muscles: [], bodyParts: [], equipment: [] };
const CATALOG_PAGES: CatalogName[] = ['muscles', 'bodyParts', 'equipment'];

export default function App() {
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
            </Nav>
            {usingEmulator && <Badge bg="warning" text="dark">Firestore Emulator</Badge>}
          </Navbar.Collapse>
        </Container>
      </Navbar>

      <Container fluid className="pb-4">
        {catalogsError && (
          <Alert variant="warning">
            Catálogos auxiliares não carregados ({catalogsError}). Os valores serão exibidos como IDs.
          </Alert>
        )}
        {page === 'exercises'
          ? <ExercisesPage catalogs={catalogs} />
          : <CatalogPage key={page} catalog={page} items={catalogs[page]} loading={catalogsLoading}
              onChanged={reloadCatalogs} />}
      </Container>
    </>
  );
}
