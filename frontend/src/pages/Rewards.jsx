import { useState } from 'react';
import { api } from '../services/api.js';
import { useFetch } from '../services/hooks.js';
import { fmtDateTime, fmtNum, newRequestKey } from '../services/format.js';
import { useToast } from '../context/ToastContext.jsx';
import { Alert, Button, Card, DataTable, EmptyState, ErrorBanner, LoadingBlock, Modal, PageHeader, StatusBadge } from '../components/ui.jsx';

export default function Rewards() {
  const toast = useToast();
  const [target, setTarget] = useState(null);
  const [requestKey, setRequestKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState('');

  const { data, loading, error, reload } = useFetch(async () => {
    const [rewards, wallet, redemptions] = await Promise.all([api.listRewards(), api.wallet(), api.myRedemptions()]);
    return { rewards, wallet, redemptions };
  }, []);

  if (loading) return <LoadingBlock />;
  if (error) return <ErrorBanner message={error} onRetry={reload} />;
  const { rewards, wallet, redemptions } = data;
  const balance = wallet.available_balance;

  // A new idempotency key is created each time the confirmation dialog opens, so a double click cannot redeem twice.
  const openConfirm = (r) => { setTarget(r); setRequestKey(newRequestKey()); setFormError(''); };

  const confirm = async () => {
    setBusy(true);
    setFormError('');
    try {
      const res = await api.redeem(target.reward_id, requestKey);
      toast.success(`${res.message} New balance: ${fmtNum(res.data.balance)} points.`);
      setTarget(null);
      reload();
    } catch (err) {
      setFormError(err.message);   // e.g. BR-06 "You do not have enough points to redeem this reward."
      reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        title="Reward Catalogue"
        subtitle="Redeem your points for rewards offered within the college."
        actions={<div className="rounded-lg bg-brand-50 px-4 py-2 text-sm text-brand-800">Your balance: <strong>{fmtNum(balance)} pts</strong></div>}
      />

      {rewards.length === 0 ? (
        <Card><EmptyState title="No rewards available" text="The administrator has not added any rewards yet." /></Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rewards.map((r) => {
            const out = r.availability !== 'AVAILABLE';
            const short = r.required_points - balance;
            return (
              <div key={r.reward_id} className="flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="font-semibold text-slate-900">{r.reward_name}</h3>
                  <StatusBadge status={r.availability} />
                </div>
                <p className="mt-1 flex-1 text-sm text-slate-500">{r.description || 'No description provided.'}</p>
                <div className="mt-4 flex items-end justify-between">
                  <div>
                    <p className="text-2xl font-bold text-brand-700">{fmtNum(r.required_points)} <span className="text-sm font-medium text-slate-500">pts</span></p>
                    <p className="text-xs text-slate-500">{out ? 'Not in stock' : `${r.available_quantity} left`}</p>
                  </div>
                  <Button size="sm" disabled={out || short > 0} onClick={() => openConfirm(r)}>Redeem</Button>
                </div>
                {!out && short > 0 && <p className="mt-2 text-xs text-amber-700">You need {fmtNum(short)} more points.</p>}
              </div>
            );
          })}
        </div>
      )}

      <Card title="My redemptions" className="mt-8" bodyClassName="p-0">
        <DataTable
          rows={redemptions}
          rowKey="redemption_id"
          empty={<EmptyState title="No redemptions yet" text="Rewards you redeem will be listed here." />}
          columns={[
            { key: 'reward', header: 'Reward', render: (r) => <span className="font-medium text-slate-900">{r.reward_name}</span> },
            { key: 'pts', header: 'Points used', align: 'right', render: (r) => fmtNum(r.points_used) },
            { key: 'date', header: 'Date', render: (r) => fmtDateTime(r.redeemed_at) },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> }
          ]}
        />
      </Card>

      <Modal
        open={!!target}
        title="Confirm redemption"
        onClose={() => setTarget(null)}
        footer={<><Button variant="secondary" onClick={() => setTarget(null)}>Cancel</Button><Button loading={busy} onClick={confirm}>Redeem now</Button></>}
      >
        {target && (
          <div className="space-y-3 text-sm text-slate-600">
            {formError && <Alert tone="error">{formError}</Alert>}
            <p>Redeem <strong className="text-slate-900">{target.reward_name}</strong> for <strong className="text-slate-900">{fmtNum(target.required_points)} points</strong>?</p>
            <p>Your balance after redemption: <strong className="text-slate-900">{fmtNum(balance - target.required_points)} points</strong>.</p>
          </div>
        )}
      </Modal>
    </>
  );
}
