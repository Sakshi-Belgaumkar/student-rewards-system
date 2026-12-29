import { useState } from 'react';
import { api } from '../../services/api.js';
import { useFetch } from '../../services/hooks.js';
import { fmtDate, fmtDateTime } from '../../services/format.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Alert, Badge, Button, Card, DataTable, EmptyState, ErrorBanner, Field, LoadingBlock, Modal, PageHeader, StatusBadge, Tabs } from '../../components/ui.jsx';

export default function Submissions() {
  const toast = useToast();
  const [status, setStatus] = useState('PENDING');
  const [target, setTarget] = useState(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState('');
  const [formError, setFormError] = useState('');

  const { data, loading, error, reload } = useFetch(() => api.listSubmissions({ status: status === 'ALL' ? '' : status, limit: 200 }), [status]);

  const open = (s) => { setTarget(s); setNote(''); setFormError(''); };

  const decide = async (decision) => {
    setBusy(decision);
    setFormError('');
    try {
      const res = await api.reviewSubmission(target.submission_id, { decision, note });
      toast.success(res.message);
      (res.warnings || []).forEach((w) => toast.warn(`${w.ruleId}: ${w.message}`));
      setTarget(null);
      reload();
    } catch (err) {
      setFormError(err.message);
      if (err.status === 409) reload();
    } finally {
      setBusy('');
    }
  };

  return (
    <>
      <PageHeader title="Verify Activities" subtitle="Approving a submission credits the student's wallet through the ledger, exactly once." />
      <Tabs value={status} onChange={setStatus} tabs={[
        { value: 'PENDING', label: 'Pending' }, { value: 'APPROVED', label: 'Approved' }, { value: 'REJECTED', label: 'Rejected' }, { value: 'ALL', label: 'All' }
      ]} />

      {loading ? <LoadingBlock /> : error ? <ErrorBanner message={error} onRetry={reload} /> : (
        <Card bodyClassName="p-0">
          <DataTable
            rows={data}
            rowKey="submission_id"
            empty={<EmptyState title={status === 'PENDING' ? 'Nothing waiting for review' : 'No submissions found'} text="New student submissions will appear here." />}
            columns={[
              { key: 'student', header: 'Student', render: (s) => (<div><p className="font-medium text-slate-900">{s.student_name}</p><p className="text-xs text-slate-500">{s.register_number}</p></div>) },
              { key: 'activity', header: 'Activity', render: (s) => (<div><p className="text-slate-900">{s.activity_name}</p><p className="text-xs text-slate-500">{s.activity_type} - {fmtDate(s.activity_date)}</p></div>) },
              { key: 'points', header: 'Points', align: 'right', render: (s) => <span className="font-semibold">{s.points_value}</span> },
              { key: 'evidence', header: 'Evidence', render: (s) => s.evidence_note ? <span className="line-clamp-2 max-w-[16rem] text-slate-600">{s.evidence_note}</span> : (s.evidence_missing ? <Badge tone="amber">No evidence</Badge> : <span className="text-slate-400">-</span>) },
              { key: 'status', header: 'Status', render: (s) => <StatusBadge status={s.status} /> },
              { key: 'act', header: '', align: 'right', render: (s) => <Button size="sm" variant={s.status === 'PENDING' ? 'primary' : 'secondary'} onClick={() => open(s)}>{s.status === 'PENDING' ? 'Review' : 'View'}</Button> }
            ]}
          />
        </Card>
      )}

      <Modal
        open={!!target}
        title="Review submission"
        onClose={() => setTarget(null)}
        footer={target && target.status === 'PENDING' ? (
          <>
            <Button variant="secondary" onClick={() => setTarget(null)}>Close</Button>
            <Button variant="danger" loading={busy === 'REJECT'} disabled={!!busy} onClick={() => decide('REJECT')}>Reject</Button>
            <Button variant="success" loading={busy === 'APPROVE'} disabled={!!busy} onClick={() => decide('APPROVE')}>Approve and award {target.points_value} pts</Button>
          </>
        ) : <Button variant="secondary" onClick={() => setTarget(null)}>Close</Button>}
      >
        {target && (
          <div className="space-y-4 text-sm">
            {formError && <Alert tone="error">{formError}</Alert>}
            {target.evidence_missing && <Alert tone="warn">Warning: consider adding supporting evidence before approval.</Alert>}
            <dl className="grid grid-cols-3 gap-y-2">
              <dt className="text-slate-500">Student</dt><dd className="col-span-2 font-medium">{target.student_name} ({target.register_number})</dd>
              <dt className="text-slate-500">Activity</dt><dd className="col-span-2">{target.activity_name}</dd>
              <dt className="text-slate-500">Type</dt><dd className="col-span-2">{target.activity_type}</dd>
              <dt className="text-slate-500">Points</dt><dd className="col-span-2 font-semibold">{target.points_value}</dd>
              <dt className="text-slate-500">Submitted</dt><dd className="col-span-2">{fmtDateTime(target.submitted_at)}</dd>
              <dt className="text-slate-500">Evidence</dt><dd className="col-span-2 whitespace-pre-wrap">{target.evidence_note || 'None provided'}</dd>
              {target.status !== 'PENDING' && (<><dt className="text-slate-500">Decision</dt><dd className="col-span-2"><StatusBadge status={target.status} /> by {target.verified_by_name || '-'} on {fmtDateTime(target.verified_at)}</dd><dt className="text-slate-500">Note</dt><dd className="col-span-2">{target.review_note || '-'}</dd></>)}
            </dl>
            {target.status === 'PENDING' && (
              <Field label="Review note" htmlFor="rnote" hint="Optional. Visible to the student.">
                <textarea id="rnote" rows={3} maxLength={500} className="input" value={note} onChange={(e) => setNote(e.target.value)} />
              </Field>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
