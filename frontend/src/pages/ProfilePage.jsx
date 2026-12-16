// View and update your name and email, or delete account.
import { useState } from 'react';
import { Alert, Button, Card, Form } from 'react-bootstrap';
import { api, errorMessage } from '../api';

export default function ProfilePage({ user, onUpdate, onDeleted }) {
  const [name, setName] = useState(user.name);
  const [email, setEmail] = useState(user.email);
  const [message, setMessage] = useState(null);

  async function save(e) {
    e.preventDefault();
    try {
      const res = await api.put('/users/me', { name, email });
      onUpdate(res.data);
      setMessage({ type: 'success', text: 'Profile updated.' });
    } catch (err) {
      setMessage({ type: 'danger', text: errorMessage(err) });
    }
  }

  async function deleteAccount() {
    if (!window.confirm('Delete your account, watchlist and all notes? cannot be undone.')) return;
    await api.delete('/users/me');
    onDeleted();
  }

  return (
    <div style={{ maxWidth: 480 }}>
      <h1 className="h3 mb-3">Your profile</h1>
      {message && <Alert variant={message.type}>{message.text}</Alert>}

      <Card className="mb-3">
        <Card.Body>
          <Form onSubmit={save}>
            <Form.Group className="mb-3" controlId="name">
              <Form.Label>Name</Form.Label>
              <Form.Control value={name} onChange={(e) => setName(e.target.value)} />
            </Form.Group>
            <Form.Group className="mb-3" controlId="email">
              <Form.Label>Email</Form.Label>
              <Form.Control type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            </Form.Group>
            <Button type="submit">Save</Button>
          </Form>
        </Card.Body>
      </Card>

      <Button variant="danger" onClick={deleteAccount}>Delete account</Button>
    </div>
  );
}
