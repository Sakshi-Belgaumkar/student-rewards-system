import { useState } from 'react';
import { api } from '../../services/api.js';
import { useFetch } from '../../services/hooks.js';
import { fmtDateTime } from '../../services/format.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Alert, Badge, Button, Card, DataTable, EmptyState, ErrorBanner, Field, LoadingBlock, Modal, PageHeader, PointsText, StatusBadge, Tabs } from '../../components/ui.jsx';

const TYPE_LABEL = { LARGE_AWARD: 'Large award', RAPID_AWARDS: 'Rapid awards', MISSING_EVIDENCE: 'Missing evidence' };

export default function Alerts() {
  const toast = useToast();
  const [status, setStatus] = useState('OPEN');
  const [target, setTarget] = useState(null);
  const [decision, setDecision] = useState('REVIEWED');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const { data, loading, error, reload } = useFetch(() => api.listAlerts({ status, limit: 100 }), [status]);

  const save = async () => {
    setBusy(true);
    setFormError('');
    try {
      const res = await api.reviewAlert(target.alert_id, { status: decision, note });
      toast.success(res.message);
      setTarget(null);
      reload();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Review Alerts" subtitle="Warnings raised by soft rules BR-09, BR-10 and BR-11. Nothing is blocked or penalised automatically." />
      <Tabs value={status} onChange={setStatus} tabs={[
        { value: 'OPEN', label: 'Open' }, { value: 'REVIEWED', label: 'Reviewed' }, { value: 'DISMISSED', label: 'Dismissed' }, { value: '', label: 'All' }
      ]} />
      {loading ? <LoadingBlock /> : error ? <ErrorBanner message={error} onRetry={reload} /> : (
        <Card bodyClassName="p-0">
          <DataTable
            rows={data}
            rowKey="alert_id"
            empty={<EmptyState title={status === 'OPEN' ? 'No open alerts' : 'No alerts found'} text="Alerts appear here when an award looks unusual." />}
            columns={[
              { key: 'r', header: 'Rule', render: (a) => <Badge tone="amber">{a.rule_id} - {TYPE_LABEL[a.alert_type] || a.alert_type}</Badge> },
              { key: 's', header: 'Student', render: (a) => (<div><p className="font-medium text-slate-900">{a.student_name}</p><p className="text-xs text-slate-500">{a.register_number}</p></div>) },
              { key: 'p', header: 'Award', align: 'right', render: (a) => <PointsText value={a.points_change} /> },
              { key: 'm', header: 'Message', render: (a) => <span className="text-slate-600">{a.message}</span> },
              { key: 'd', header: 'Raised', render: (a) => fmtDateTime(a.created_at) },
              { key: 'st', header: 'Status', render: (a) => <StatusBadge status={a.alert_status} /> },
              { key: 'x', header: '', align: 'right', render: (a) => a.alert_status === 'OPEN'
                ? <Button size="sm" onClick={() => { setTarget(a); setDecision('REVIEWED'); setNote(''); setFormError(''); }}>Review</Button>
                : <span className="text-xs text-slate-500">{a.reviewed_by_name || ''}</span> }
            ]}
          />
        </Card>
      )}

      <Modal open={!!target} title="Review alert" onClose={() => setTarget(null)}
        footer={<><Button variant="secondary" onClick={() => setTarget(null)}>Cancel</Button><Button loading={busy} onClick={save}>Save decision</Button></>}>
        {target && (
          <div className="space-y-4 text-sm">
            {formError && <Alert tone="error">{formError}</Alert>}
            <Alert tone="warn">{target.message}</Alert>
            <p className="text-slate-600">{target.student_name} - {target.description} ({target.points_change > 0 ? '+' : ''}{target.points_change} points)</p>
            <Field label="Decision" htmlFor="dec">
              <select id="dec" className="input" value={decision} onChange={(e) => setDecision(e.target.value)}>
                <option value="REVIEWED">Reviewed - award is legitimate</option>
                <option value="DISMISSED">Dismissed - not a concern</option>
              </select>
            </Field>
            <Field label="Note" htmlFor="anote" hint="Optional.">
              <textarea id="anote" rows={3} maxLength={500} className="input" value={note} onChange={(e) => setNote(e.target.value)} />
            </Field>
          </div>
        )}
      </Modal>
    </>
  );
}
