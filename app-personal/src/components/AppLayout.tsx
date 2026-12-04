import { Button, Container, Nav, Navbar } from 'react-bootstrap';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { usingEmulator } from '../config/firebase';
import { useAuth } from '../context/authContext';
import { logout } from '../services/authService';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { faArrowLeft } from '@fortawesome/free-solid-svg-icons';
export function AppLayout() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  return (
    <>
      <Navbar bg="dark" variant="dark" expand="md" className="mb-1">
        <Container>
          <Navbar.Brand>Academia · Personal</Navbar.Brand>
          <Navbar.Toggle aria-controls="main-nav" />
          <Navbar.Collapse id="main-nav">
            <Nav className="me-auto">
              <Nav.Link as={NavLink} to="/" end>Início</Nav.Link>
              <Nav.Link as={NavLink} to="/alunos">Alunos</Nav.Link>
              <Nav.Link as={NavLink} to="/treinos">Treinos</Nav.Link>
              <Nav.Link as={NavLink} to="/perfil">Perfil</Nav.Link>
            </Nav>
            <div className="d-flex align-items-center gap-3">
              {usingEmulator && <span className="badge text-bg-warning">Firebase Emulator</span>}
              <span className="text-light small">{profile?.name}</span>
              <Button size="sm" variant="outline-light" onClick={() => void logout()}>Sair</Button>
            </div>
          </Navbar.Collapse>
        </Container>
      </Navbar>
      <Container className="pb-4">
        <Button className='my-2' onClick={() => navigate(-1)}><FontAwesomeIcon icon={faArrowLeft}/>Voltar</Button>
        <Outlet />
      </Container>
    </>
  );
}
