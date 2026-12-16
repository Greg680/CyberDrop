// Pop up for one watchlist item: details, affected device and notes. One text box used to add a new note and edit an existing one
import { useEffect, useState } from 'react';
import { Alert, Button, Form, ListGroup, Modal } from 'react-bootstrap';
import { api, errorMessage } from '../api';
import { ExploitedBadge, SeverityBadge } from './Badges';

export default function NotesModal({ item, onClose, onSaved }) {
  const [device, setDevice] = useState(item.affectedDevice || '');
  const [notes, setNotes] = useState([]);
  const [text, setText] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get(`/watchlist/${item.id}/notes`)
      .then((res) => setNotes(res.data))
      .catch((err) => setError(errorMessage(err)));
  }, [item.id]);

  async function saveDevice() {
    try {
      await api.put(`/watchlist/${item.id}`, { affectedDevice: device });
      onSaved();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function saveNote() {
    try {
      if (editingId) {
        const res = await api.put(`/notes/${editingId}`, { content: text });
        setNotes(notes.map((n) => (n.id === editingId ? res.data : n)));
      } else {
        const res = await api.post(`/watchlist/${item.id}/notes`, { content: text });
        setNotes([...notes, res.data]);
      }
      setText('');
      setEditingId(null);
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  function startEdit(note) {
    setEditingId(note.id);
    setText(note.content);
  }

  async function deleteNote(id) {
    try {
      await api.delete(`/notes/${id}`);
      setNotes(notes.filter((n) => n.id !== id));
      if (id === editingId) {
        setEditingId(null);
        setText('');
      }
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <Modal show onHide={onClose} size="lg">
      <Modal.Header closeButton>
        <Modal.Title>{item.cveId}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        {error && <Alert variant="danger">{error}</Alert>}

        <p>
          <SeverityBadge severity={item.severity} score={item.cvssScore} /> <ExploitedBadge exploited={item.exploited} />
        </p>
        <p>{item.summary}</p>
        <p>
          <a href={item.sourceUrl} target="_blank" rel="noreferrer">View on NVD</a>
        </p>

        <Form.Label>Affected device</Form.Label>
        <div className="d-flex gap-2 mb-4">
          <Form.Control value={device} onChange={(e) => setDevice(e.target.value)} maxLength={200} />
          <Button onClick={saveDevice}>Save</Button>
        </div>

        <h6>Notes</h6>
        {notes.length === 0 && <p className="text-muted">No notes yet.</p>}
        <ListGroup className="mb-3">
          {notes.map((note) => (
            <ListGroup.Item key={note.id} className="d-flex justify-content-between gap-2">
              <span style={{ whiteSpace: 'pre-wrap' }}>{note.content}</span>
              <span className="text-nowrap">
                <Button size="sm" variant="outline-primary" onClick={() => startEdit(note)}>Edit</Button>{' '}
                <Button size="sm" variant="outline-danger" onClick={() => deleteNote(note.id)}>Delete</Button>
              </span>
            </ListGroup.Item>
          ))}
        </ListGroup>

        <Form.Control
          as="textarea"
          rows={2}
          placeholder="Write a note"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={2000}
        />
        <div className="mt-2">
          <Button size="sm" onClick={saveNote} disabled={!text.trim()}>
            {editingId ? 'Save changes' : 'Add note'}
          </Button>{' '}
          {editingId && (
            <Button size="sm" variant="outline-secondary" onClick={() => { setEditingId(null); setText(''); }}>
              Cancel
            </Button>
          )}
        </div>
      </Modal.Body>
    </Modal>
  );
}
