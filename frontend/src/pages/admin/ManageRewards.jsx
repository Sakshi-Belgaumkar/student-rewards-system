import { useState } from 'react';
import { api } from '../../services/api.js';
import { useFetch } from '../../services/hooks.js';
import { fmtNum } from '../../services/format.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Alert, Button, Card, DataTable, EmptyState, ErrorBanner, Field, LoadingBlock, Modal, PageHeader, StatusBadge } from '../../components/ui.jsx';

const EMPTY = { reward_name: '', description: '', required_points: '', available_quantity: '0', reward_status: 'ACTIVE' };

export default function ManageRewards() {
  const toast = useToast();
  const [form, setForm] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const { data, loading, error: loadError, reload } = useFetch(() => api.listRewards(), []);

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const body = {
        reward_name: form.reward_name, description: form.description,
        required_points: form.required_points, available_quantity: form.available_quantity, reward_status: form.reward_status
      };
      const res = form.reward_id ? await api.updateReward(form.reward_id, body) : await api.createReward(body);
      toast.success(res.message);
      setForm(null);
      reload();
    } catch (err) {
      setError(err.message);   // e.g. BR-12 "Enter a reward cost greater than zero."
    } finally {
      setBusy(false);
    }
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  return (
    <>
      <PageHeader title="Reward Catalogue" subtitle="Manage rewards, their cost, stock and availability."
        actions={<Button onClick={() => { setError(''); setForm({ ...EMPTY }); }}>Add reward</Button>} />

      {loading ? <LoadingBlock /> : loadError ? <ErrorBanner message={loadError} onRetry={reload} /> : (
        <Card bodyClassName="p-0">
          <DataTable
            rows={data}
            rowKey="reward_id"
            empty={<EmptyState title="No rewards yet" text="Add a reward students can redeem." />}
            columns={[
              { key: 'n', header: 'Reward', render: (r) => (<div><p className="font-medium text-slate-900">{r.reward_name}</p>{r.description && <p className="text-xs text-slate-500">{r.description}</p>}</div>) },
              { key: 'c', header: 'Cost', align: 'right', render: (r) => <span className="font-semibold">{fmtNum(r.required_points)}</span> },
              { key: 'q', header: 'In stock', align: 'right', render: (r) => r.available_quantity },
              { key: 's', header: 'Status', render: (r) => <StatusBadge status={r.reward_status} /> },
              { key: 'v', header: 'Availability', render: (r) => <StatusBadge status={r.availability} /> },
              { key: 'a', header: '', align: 'right', render: (r) => <Button size="sm" variant="secondary" onClick={() => { setError(''); setForm({ ...r, description: r.description || '', required_points: String(r.required_points), available_quantity: String(r.available_quantity) }); }}>Edit</Button> }
            ]}
          />
        </Card>
      )}

      <Modal open={!!form} title={form?.reward_id ? 'Edit reward' : 'Add reward'} onClose={() => setForm(null)}
        footer={<><Button variant="secondary" onClick={() => setForm(null)}>Cancel</Button><Button loading={busy} onClick={save}>Save</Button></>}>
        {form && (
          <div className="space-y-4">
            {error && <Alert tone="error">{error}</Alert>}
            <Field label="Reward name" htmlFor="rn" required><input id="rn" className="input" value={form.reward_name} onChange={set('reward_name')} /></Field>
            <Field label="Description" htmlFor="rd"><textarea id="rd" rows={2} className="input" value={form.description} onChange={set('description')} /></Field>
            <div className="grid grid-cols-3 gap-3">
              <Field label="Cost (points)" htmlFor="rc" required><input id="rc" inputMode="numeric" className="input" value={form.required_points} onChange={set('required_points')} /></Field>
              <Field label="Quantity" htmlFor="rq" required><input id="rq" inputMode="numeric" className="input" value={form.available_quantity} onChange={set('available_quantity')} /></Field>
              <Field label="Status" htmlFor="rs">
                <select id="rs" className="input" value={form.reward_status} onChange={set('reward_status')}>
                  <option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option>
                </select>
              </Field>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
