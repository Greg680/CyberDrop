// Search NVD by keyword or CVE ID, and add results to watchlist.
import { useState } from 'react';
import { Alert, Button, Card, Form, InputGroup } from 'react-bootstrap';
import { api, errorMessage } from '../api';
import { ExploitedBadge, SeverityBadge } from '../components/Badges';

export default function SearchPage() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  async function search(e) {
    e.preventDefault();
    setMessage('');
    setLoading(true);
    try {
      const res = await api.get('/search', { params: { q: query } });
      setResults(res.data.results);
      if (res.data.results.length === 0) setMessage('No vulnerabilities found.');
    } catch (err) {
      setMessage(errorMessage(err));
    }
    setLoading(false);
  }

  async function addToWatchlist(cveId) {
    try {
      await api.post('/watchlist', { cveId });
      setMessage(`${cveId} added to your watchlist.`);
    } catch (err) {
      setMessage(errorMessage(err));
    }
  }

  return (
    <>
      <h1 className="h3 mb-3">Search vulnerabilities</h1>
      <Form onSubmit={search} className="mb-3">
        <InputGroup>
          <Form.Control
            placeholder='e.g. "cisco rv340" or "CVE-2020-3357"'
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <Button type="submit" disabled={loading}>
            {loading ? 'Searching...' : 'Search'}
          </Button>
        </InputGroup>
      </Form>

      {message && <Alert variant="info">{message}</Alert>}

      {results.map((r) => (
        <Card key={r.cveId} className="mb-3">
          <Card.Body>
            <div className="d-flex justify-content-between align-items-start gap-2">
              <div>
                <strong>{r.cveId}</strong> <SeverityBadge severity={r.severity} score={r.cvssScore} />{' '}
                <ExploitedBadge exploited={r.exploited} />
              </div>
              <Button size="sm" onClick={() => addToWatchlist(r.cveId)}>
                Add to watchlist
              </Button>
            </div>
            <p className="mt-2 mb-1 cd-summary">{r.summary}</p>
            <a href={r.sourceUrl} target="_blank" rel="noreferrer" className="small">View on NVD</a>
          </Card.Body>
        </Card>
      ))}
    </>
  );
}
