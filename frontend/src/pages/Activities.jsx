import { useState } from 'react';
import { api } from '../services/api.js';
import { useFetch } from '../services/hooks.js';
import { fmtDate, fmtDateTime } from '../services/format.js';
import { useToast } from '../context/ToastContext.jsx';
import { Alert, Badge, Button, Card, DataTable, EmptyState, ErrorBanner, Field, LoadingBlock, Modal, PageHeader, StatusBadge, Tabs } from '../components/ui.jsx';

export default function Activities() {
  const toast = useToast();
  const [tab, setTab] = useState('available');
  const [target, setTarget] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const { data, loading, error, reload } = useFetch(async () => {
    const [activities, submissions] = await Promise.all([api.listActivities(), api.mySubmissions()]);
    return { activities, submissions };
  }, []);

  if (loading) return <LoadingBlock />;
  if (error) return <ErrorBanner message={error} onRetry={reload} />;
  const { activities, submissions } = data;
  const submittedBy = new Map(submissions.map((s) => [s.activity_id, s]));

  const openSubmit = (a) => { setTarget(a); setNote(''); setFormError(''); };

  const submit = async () => {
    setBusy(true);
    setFormError('');
    try {
      const res = await api.submitActivity({ activity_id: target.activity_id, evidence_note: note });
      toast.success(res.message);
      (res.warnings || []).forEach((w) => toast.warn(w.message));
      setTarget(null);
      setTab('mine');
      reload();
    } catch (err) {
      setFormError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Activities" subtitle="Submit your participation. Points are credited only after an administrator approves it." />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'available', label: 'Available activities' }, { value: 'mine', label: `My submissions (${submissions.length})` }]} />

      {tab === 'available' ? (
        <Card bodyClassName="p-0">
          <DataTable
            rows={activities}
            rowKey="activity_id"
            empty={<EmptyState title="No activities yet" text="Activities added by the administrator will appear here." />}
            columns={[
              { key: 'name', header: 'Activity', render: (a) => (<div><p className="font-medium text-slate-900">{a.activity_name}</p>{a.description && <p className="text-xs text-slate-500">{a.description}</p>}</div>) },
              { key: 'type', header: 'Type', render: (a) => <Badge tone="brand">{a.activity_type}</Badge> },
              { key: 'date', header: 'Date', render: (a) => fmtDate(a.activity_date) },
              { key: 'points', header: 'Points', align: 'right', render: (a) => <span className="font-semibold text-slate-900">{a.points_value}</span> },
              {
                key: 'action', header: '', align: 'right',
                render: (a) => {
                  const s = submittedBy.get(a.activity_id);
                  if (s) return <StatusBadge status={s.status} />;
                  if (!a.rule_active) return <Badge>Closed</Badge>;
                  return <Button size="sm" onClick={() => openSubmit(a)}>Submit</Button>;
                }
              }
            ]}
          />
        </Card>
      ) : (
        <Card bodyClassName="p-0">
          <DataTable
            rows={submissions}
            rowKey="submission_id"
            empty={<EmptyState title="No submissions yet" text="Pick an activity from the Available tab and submit your participation." />}
            columns={[
              { key: 'name', header: 'Activity', render: (s) => <span className="font-medium text-slate-900">{s.activity_name}</span> },
              { key: 'points', header: 'Points', align: 'right', render: (s) => s.points_value },
              { key: 'submitted', header: 'Submitted', render: (s) => fmtDateTime(s.submitted_at) },
              { key: 'status', header: 'Status', render: (s) => <StatusBadge status={s.status} /> },
              { key: 'note', header: 'Reviewer note', render: (s) => <span className="text-slate-500">{s.review_note || '-'}</span> }
            ]}
          />
        </Card>
      )}

      <Modal
        open={!!target}
        title={target ? `Submit: ${target.activity_name}` : ''}
        onClose={() => setTarget(null)}
        footer={<><Button variant="secondary" onClick={() => setTarget(null)}>Cancel</Button><Button loading={busy} onClick={submit}>Submit for verification</Button></>}
      >
        {target && (
          <div className="space-y-4">
            {formError && <Alert tone="error">{formError}</Alert>}
            <p className="text-sm text-slate-600">Approved participation earns <strong>{target.points_value} points</strong>.</p>
            <Field label="Supporting details" htmlFor="evidence" hint={target.evidence_expected ? 'Evidence is normally expected for this type, e.g. a certificate link or organiser name.' : 'Optional: add a certificate link, organiser name or any note.'}>
              <textarea id="evidence" rows={4} maxLength={1000} className="input" value={note} onChange={(e) => setNote(e.target.value)} />
            </Field>
          </div>
        )}
      </Modal>
    </>
  );
}
