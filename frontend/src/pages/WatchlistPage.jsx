//watchlist: dashboard cards, status filter, and table of saved CVEs.
import { useEffect, useState } from 'react';
import { Alert, Button, Form, Table } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { api, errorMessage } from '../api';
import { ExploitedBadge, SeverityBadge } from '../components/Badges';
import SummaryCards from '../components/SummaryCards';
import NotesModal from '../components/NotesModal';

const STATUSES = ['Open', 'In progress', 'Patched', 'Accepted risk'];

export default function WatchlistPage() {
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [openItem, setOpenItem] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  // Load list and dashboard counts
  async function load() {
    try {
      const params = statusFilter ? { status: statusFilter } : {};
      const list = await api.get('/watchlist', { params });
      const counts = await api.get('/watchlist/summary');
      setItems(list.data);
      setSummary(counts.data);
    } catch (err) {
      setError(errorMessage(err));
    }
    setLoading(false);
  }

  //runs when page opens and when the filter changes
  useEffect(() => {
    load();
  }, [statusFilter]);

  async function changeStatus(id, status) {
    try {
      await api.put(`/watchlist/${id}`, { status });
      load();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function removeItem(item) {
    if (!window.confirm(`Remove ${item.cveId} and its notes from your watchlist?`)) return;
    try {
      await api.delete(`/watchlist/${item.id}`);
      load();
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  return (
    <>
      <div className="d-flex justify-content-between align-items-center mb-3">
        <h1 className="h3 mb-0">Your watchlist</h1>
        <Button as={Link} to="/search">Add from search</Button>
      </div>

      {error && <Alert variant="danger">{error}</Alert>}
      <SummaryCards summary={summary} />

      <Form.Select
        className="mb-3"
        style={{ maxWidth: 220 }}
        value={statusFilter}
        onChange={(e) => setStatusFilter(e.target.value)}
        aria-label="Filter by status"
      >
        <option value="">All statuses</option>
        {STATUSES.map((s) => <option key={s}>{s}</option>)}
      </Form.Select>

      {loading && <p className="text-muted">Loading...</p>}
      {!loading && items.length === 0 && statusFilter && <p className="text-muted">No items with status "{statusFilter}".</p>}
      {!loading && items.length === 0 && !statusFilter && (
        <p className="text-muted">
          Nothing here yet. <Link to="/search">Search for a vulnerability</Link> to start tracking it.
        </p>
      )}
      {items.length > 0 && (
        <Table bordered hover responsive className="bg-white align-middle">
          <thead>
            <tr>
              <th>CVE</th>
              <th>Severity</th>
              <th>Affected device</th>
              <th>Status</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td>
                  <strong>{item.cveId}</strong> <ExploitedBadge exploited={item.exploited} />
                </td>
                <td><SeverityBadge severity={item.severity} score={item.cvssScore} /></td>
                <td>{item.affectedDevice || '-'}</td>
                <td>
                  <Form.Select size="sm" value={item.status} onChange={(e) => changeStatus(item.id, e.target.value)}>
                    {STATUSES.map((s) => <option key={s}>{s}</option>)}
                  </Form.Select>
                </td>
                <td className="text-nowrap">
                  <Button size="sm" variant="outline-primary" onClick={() => setOpenItem(item)}>Notes</Button>{' '}
                  <Button size="sm" variant="outline-danger" onClick={() => removeItem(item)}>Remove</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}

      {openItem && <NotesModal item={openItem} onClose={() => setOpenItem(null)} onSaved={load} />}
    </>
  );
}
