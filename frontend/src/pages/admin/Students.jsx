import { useState } from 'react';
import { api } from '../../services/api.js';
import { useFetch } from '../../services/hooks.js';
import { fmtDateTime, fmtNum } from '../../services/format.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Alert, Button, Card, DataTable, EmptyState, ErrorBanner, Field, LoadingBlock, Modal, PageHeader, PointsText, StatusBadge } from '../../components/ui.jsx';

export default function Students() {
  const toast = useToast();
  const [adjust, setAdjust] = useState(null);
  const [history, setHistory] = useState(null);
  const [histRows, setHistRows] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState('');

  const { data, loading, error: loadError, reload } = useFetch(() => api.listStudents(), []);

  const submitAdjust = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await api.adjustPoints({ student_id: adjust.student_id, points_change: adjust.points_change, description: adjust.description });
      toast.success(`${res.message} New balance: ${fmtNum(res.data.balance)}.`);
      setAdjust(null);
      reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (s) => {
    const next = s.account_status === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      const res = await api.setStudentStatus(s.student_id, next);
      toast.success(res.message);
      reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const showHistory = async (s) => {
    setHistory(s);
    setHistRows(null);
    try {
      setHistRows(await api.allTransactions({ student_id: s.student_id, limit: 100 }));
    } catch (err) {
      toast.error(err.message);
      setHistory(null);
    }
  };

  const rows = (data || []).filter((s) => `${s.full_name} ${s.register_number} ${s.email}`.toLowerCase().includes(q.trim().toLowerCase()));

  return (
    <>
      <PageHeader title="Students" subtitle="Balances are derived from the ledger. Adjustments are recorded as ledger entries." />
      {loading ? <LoadingBlock /> : loadError ? <ErrorBanner message={loadError} onRetry={reload} /> : (
        <Card bodyClassName="p-0" title={`${data.length} students`} actions={<input className="input !w-56" placeholder="Search name or register no." value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search students" />}>
          <DataTable
            rows={rows}
            rowKey="student_id"
            empty={<EmptyState title="No students found" />}
            columns={[
              { key: 'n', header: 'Student', render: (s) => (<div><p className="font-medium text-slate-900">{s.full_name}</p><p className="text-xs text-slate-500">{s.email}</p></div>) },
              { key: 'r', header: 'Register no.', render: (s) => <span className="font-mono text-xs">{s.register_number}</span> },
              { key: 'y', header: 'Year', render: (s) => `Year ${s.study_year}` },
              { key: 'b', header: 'Balance', align: 'right', render: (s) => <span className="font-semibold">{fmtNum(s.balance)}</span> },
              { key: 's', header: 'Status', render: (s) => <StatusBadge status={s.account_status} /> },
              { key: 'a', header: '', align: 'right', render: (s) => (
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="secondary" onClick={() => showHistory(s)}>History</Button>
                  <Button size="sm" variant="secondary" onClick={() => { setError(''); setAdjust({ student_id: s.student_id, name: s.full_name, balance: s.balance, points_change: '', description: '' }); }}>Adjust</Button>
                  <Button size="sm" variant="ghost" onClick={() => toggle(s)}>{s.account_status === 'ACTIVE' ? 'Deactivate' : 'Activate'}</Button>
                </div>) }
            ]}
          />
        </Card>
      )}

      <Modal open={!!adjust} title={adjust ? `Adjust points: ${adjust.name}` : ''} onClose={() => setAdjust(null)}
        footer={<><Button variant="secondary" onClick={() => setAdjust(null)}>Cancel</Button><Button loading={busy} onClick={submitAdjust}>Record adjustment</Button></>}>
        {adjust && (
          <div className="space-y-4">
            {error && <Alert tone="error">{error}</Alert>}
            <p className="text-sm text-slate-600">Current balance: <strong>{fmtNum(adjust.balance)}</strong> points. A negative adjustment cannot take the balance below zero.</p>
            <Field label="Points change" htmlFor="pc" hint="Use a minus sign to deduct, e.g. -20." required>
              <input id="pc" inputMode="numeric" className="input" value={adjust.points_change} onChange={(e) => setAdjust({ ...adjust, points_change: e.target.value })} />
            </Field>
            <Field label="Reason" htmlFor="pr" required>
              <input id="pr" className="input" maxLength={255} value={adjust.description} onChange={(e) => setAdjust({ ...adjust, description: e.target.value })} />
            </Field>
          </div>
        )}
      </Modal>

      <Modal open={!!history} wide title={history ? `Ledger history: ${history.full_name}` : ''} onClose={() => setHistory(null)}
        footer={<Button variant="secondary" onClick={() => setHistory(null)}>Close</Button>}>
        {histRows === null ? <LoadingBlock /> : (
          <DataTable rows={histRows} rowKey="transaction_id" empty={<EmptyState title="No transactions for this student" />}
            columns={[
              { key: 'd', header: 'Date', render: (t) => fmtDateTime(t.transaction_date) },
              { key: 't', header: 'Type', render: (t) => <StatusBadge status={t.transaction_type} /> },
              { key: 'x', header: 'Description', render: (t) => t.description },
              { key: 'p', header: 'Points', align: 'right', render: (t) => <PointsText value={t.points_change} /> }
            ]} />
        )}
      </Modal>
    </>
  );
}
