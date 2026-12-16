// dashboard count cards at the top of the watchlist.
import { Card, Col, Row } from 'react-bootstrap';
export default function SummaryCards({ summary }) {
  if (!summary) return null;

  const cards = [
    { label: 'Tracked CVEs', value: summary.total },
    { label: 'Critical', value: summary.bySeverity.CRITICAL || 0 },
    { label: 'Actively exploited', value: summary.exploited },
    { label: 'Patched', value: summary.byStatus.Patched || 0 },
  ];

  return (
    <Row className="g-3 mb-4">
      {cards.map((card) => (
        <Col xs={6} md={3} key={card.label}>
          <Card className="text-center">
            <Card.Body>
              <div className="fs-2 fw-bold">{card.value}</div>
              <div className="text-muted small">{card.label}</div>
            </Card.Body>
          </Card>
        </Col>
      ))}
    </Row>
  );
}
