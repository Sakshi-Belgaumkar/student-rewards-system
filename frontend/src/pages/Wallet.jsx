import { useState } from 'react';
import { api } from '../services/api.js';
import { useFetch } from '../services/hooks.js';
import { fmtDateTime, fmtNum } from '../services/format.js';
import { Card, DataTable, EmptyState, ErrorBanner, LoadingBlock, PageHeader, PointsText, StatCard, StatusBadge, Tabs } from '../components/ui.jsx';

export default function Wallet() {
  const [filter, setFilter] = useState('ALL');
  const { data, loading, error, reload } = useFetch(async () => {
    const [wallet, history] = await Promise.all([api.wallet(), api.myTransactions({ limit: 200 })]);
    return { wallet, history };
  }, []);

  if (loading) return <LoadingBlock />;
  if (error) return <ErrorBanner message={error} onRetry={reload} />;
  const { wallet, history } = data;
  const rows = filter === 'ALL' ? history : history.filter((t) => t.transaction_type === filter);

  return (
    <>
      <PageHeader title="My Wallet" subtitle="Your balance is calculated from every transaction in the ledger." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Available balance" value={`${fmtNum(wallet.available_balance)} pts`} tone="brand" />
        <StatCard label="Earned" value={fmtNum(wallet.total_earned)} tone="green" />
        <StatCard label="Redeemed" value={fmtNum(wallet.total_redeemed)} tone="rose" />
        <StatCard label="Adjustments" value={(wallet.net_adjustments > 0 ? '+' : '') + fmtNum(wallet.net_adjustments)} tone="slate" hint="Net manual corrections" />
      </div>

      <div className="mt-6">
        <Tabs value={filter} onChange={setFilter} tabs={[
          { value: 'ALL', label: 'All' }, { value: 'EARN', label: 'Earned' }, { value: 'REDEEM', label: 'Redeemed' }, { value: 'ADJUST', label: 'Adjustments' }
        ]} />
        <Card title="Transaction history" bodyClassName="p-0">
          <DataTable
            rows={rows}
            rowKey="transaction_id"
            empty={<EmptyState title="No transactions" text={filter === 'ALL' ? 'Earn points by getting an activity approved.' : 'No transactions of this type.'} />}
            columns={[
              { key: 'id', header: 'Ref', render: (t) => <span className="font-mono text-xs text-slate-500">#{t.transaction_id}</span> },
              { key: 'date', header: 'Date', render: (t) => fmtDateTime(t.transaction_date) },
              { key: 'type', header: 'Type', render: (t) => <StatusBadge status={t.transaction_type} /> },
              { key: 'desc', header: 'Description', render: (t) => t.description || '-' },
              { key: 'pts', header: 'Points', align: 'right', render: (t) => <PointsText value={t.points_change} /> },
              { key: 'bal', header: 'Balance after', align: 'right', render: (t) => <span className="tabular-nums text-slate-600">{fmtNum(t.balance_after)}</span> }
            ]}
          />
        </Card>
      </div>
    </>
  );
}
