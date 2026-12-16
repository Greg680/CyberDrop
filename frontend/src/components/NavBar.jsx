//top navigation bar, shown on every page.
import { Button, Container, Nav, Navbar } from 'react-bootstrap';
import { NavLink } from 'react-router-dom';

export default function NavBar({ user, onLogout }) {
  return (
    <Navbar expand="md" variant="dark" className="cd-navbar">
      <Container>
        <Navbar.Brand as={NavLink} to="/">CyberDrop</Navbar.Brand>
        <Navbar.Toggle aria-controls="main-nav" />
        <Navbar.Collapse id="main-nav">
          <Nav className="me-auto">
            <Nav.Link as={NavLink} to="/" end>Watchlist</Nav.Link>
            <Nav.Link as={NavLink} to="/search">Search</Nav.Link>
            <Nav.Link as={NavLink} to="/profile">Profile</Nav.Link>
          </Nav>
          <Navbar.Text className="me-3">{user.name}</Navbar.Text>
          <Button variant="outline-light" size="sm" onClick={onLogout}>
            Log out
          </Button>
        </Navbar.Collapse>
      </Container>
    </Navbar>
  );
}
