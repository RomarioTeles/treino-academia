import { faDumbbell, faRightFromBracket, faUser } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { Button, Container, Nav, Navbar } from 'react-bootstrap';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { usingEmulator } from '../config/firebase';
import { useAuth } from '../context/authContext';
import { logout } from '../services/authService';
export function AppLayout() {
  const { profile } = useAuth();
  const navigate = useNavigate();
  return (
    <>
      <Navbar bg="dark" variant="dark" expand="md" className="mb-4">
        <Container>
          <Navbar.Brand>Àrea do Aluno</Navbar.Brand>
          <Navbar.Toggle aria-controls="main-nav" />
          <Navbar.Collapse id="main-nav">
            <Nav className="me-auto">
              <Nav.Link as={NavLink} to="/profile" end><FontAwesomeIcon icon={faUser}/> Perfil</Nav.Link>
              <Nav.Link as={NavLink} to="/treinos"><FontAwesomeIcon icon={faDumbbell}/> Treinos</Nav.Link>
            </Nav>
            <div className="d-flex align-items-center gap-3">
              {usingEmulator && <span className="badge text-bg-warning">Firebase Emulator</span>}
              <span className="text-light small">{profile?.name}</span>
              <Button size="sm" variant="outline-light" onClick={() => void logout()}><FontAwesomeIcon icon={faRightFromBracket}/> Sair</Button>
            </div>
          </Navbar.Collapse>
        </Container>
      </Navbar>
      <Container className="pb-4">
        <Button variant='outline-warning mb-3' onClick={() => navigate(-1)}>Voltar</Button>
        <Outlet />
      </Container>
    </>
  );
}
