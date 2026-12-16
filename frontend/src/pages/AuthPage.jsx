// Log in, or create an account.
import { useState } from 'react';
import { Alert, Button, Card, Form } from 'react-bootstrap';
import { api, errorMessage } from '../api';

export default function AuthPage({ onLogin }) {
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      const res = isRegister
        ? await api.post('/auth/register', { name, email, password })
        : await api.post('/auth/login', { email, password });
      onLogin(res.data.user, res.data.token);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <div className="container py-5" style={{ maxWidth: 420 }}>
      <h1 className="h3 text-center mb-4">CyberDrop</h1>
      <Card>
        <Card.Body>
          <h2 className="h5 mb-3">{isRegister ? 'Create an account' : 'Log in'}</h2>
          {error && <Alert variant="danger">{error}</Alert>}

          <Form onSubmit={handleSubmit}>
            {isRegister && (
              <Form.Group className="mb-3" controlId="name">
                <Form.Label>Name</Form.Label>
                <Form.Control value={name} onChange={(e) => setName(e.target.value)} />
              </Form.Group>
            )}
            <Form.Group className="mb-3" controlId="email">
              <Form.Label>Email</Form.Label>
              <Form.Control type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </Form.Group>
            <Form.Group className="mb-3" controlId="password">
              <Form.Label>Password</Form.Label>
              <Form.Control type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
              {isRegister && <Form.Text>At least 8 characters with a letter and a number.</Form.Text>}
            </Form.Group>
            <Button type="submit" className="w-100">
              {isRegister ? 'Create account' : 'Log in'}
            </Button>
          </Form>

          <Button variant="link" className="w-100 mt-2" onClick={() => { setIsRegister(!isRegister); setError(''); }}>
            {isRegister ? 'Already have an account? Log in' : 'New User? Create an account'}
          </Button>
        </Card.Body>
      </Card>
    </div>
  );
}
