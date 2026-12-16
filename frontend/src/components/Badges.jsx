//coloured labels for severity and the CISA flag.
import { Badge } from 'react-bootstrap';
const COLOURS = { CRITICAL: 'danger', HIGH: 'warning', MEDIUM: 'info', LOW: 'secondary' };

export function SeverityBadge({ severity, score }) {
  return (
    <Badge bg={COLOURS[severity] || 'light'} text={severity === 'CRITICAL' || severity === 'LOW' ? undefined : 'dark'}>
      {severity} {score ?? ''}
    </Badge>
  );
}

export function ExploitedBadge({ exploited }) {
  if (!exploited) return null;
  return <Badge bg="dark">Actively exploited</Badge>;
}
