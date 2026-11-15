import { useEffect, useState } from 'react';

type Request = <T>(path: string, options?: RequestInit) => Promise<T>;
type AuditEvent = { id: string; actorId: string | null; action: string; resourceType: string; resourceId: string | null; createdAt: string };

export default function AdminAuditLogPage({ request }: { request: Request }) {
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function load() {
    setBusy(true);
    setError('');
    try {
      setEvents(await request<AuditEvent[]>('/admin/audit'));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not load audit log');
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => { void load(); }, []);

  return <section className="panel admin-panel">
    <div className="admin-toolbar"><p className="muted">Latest 100 recorded admin and order actions</p></div>
    {error && <p className="error">{error}</p>}
    <div className="table-wrap"><table className="admin-responsive-table audit-log-table"><thead><tr><th>Action</th><th>Resource</th><th>Resource ID</th><th>Actor ID</th><th>Time</th></tr></thead><tbody>
      {events.map((event) => <tr key={event.id}><td>{event.action.replaceAll('_', ' ')}</td><td>{event.resourceType}</td><td>{event.resourceId || '—'}</td><td>{event.actorId || 'System'}</td><td>{new Date(event.createdAt).toLocaleString()}</td></tr>)}
    </tbody></table>{busy && <p className="muted">Loading…</p>}{!busy && events.length === 0 && <p className="muted empty">No audit events found.</p>}</div>
  </section>;
}
