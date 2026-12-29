import { useState } from 'react';
import { api } from '../../services/api.js';
import { useFetch } from '../../services/hooks.js';
import { fmtDateTime } from '../../services/format.js';
import { Button, Card, DataTable, EmptyState, ErrorBanner, LoadingBlock, PageHeader, PointsText, StatusBadge, Tabs } from '../../components/ui.jsx';

const PAGE = 25;

export default function Ledger() {
  const [type, setType] = useState('');
  const [page, setPage] = useState(0);
  const { data, loading, error, reload } = useFetch(() => api.allTransactions({ type, limit: PAGE, offset: page * PAGE }), [type, page]);

  const total = data && data.length ? data[0].total_count : 0;
  const pages = Math.max(1, Math.ceil(total / PAGE));

  return (
    <>
      <PageHeader title="Transaction Ledger" subtitle="Every point change in the system, newest first. Entries are never edited or deleted." />
      <Tabs value={type} onChange={(v) => { setType(v); setPage(0); }} tabs={[
        { value: '', label: 'All' }, { value: 'EARN', label: 'Earned' }, { value: 'REDEEM', label: 'Redeemed' }, { value: 'ADJUST', label: 'Adjustments' }
      ]} />
      {loading ? <LoadingBlock /> : error ? <ErrorBanner message={error} onRetry={reload} /> : (
        <Card bodyClassName="p-0">
          <DataTable
            rows={data}
            rowKey="transaction_id"
            empty={<EmptyState title="No transactions" text="Nothing matches this filter." />}
            columns={[
              { key: 'id', header: 'Ref', render: (t) => <span className="font-mono text-xs text-slate-500">#{t.transaction_id}</span> },
              { key: 'd', header: 'Date', render: (t) => fmtDateTime(t.transaction_date) },
              { key: 's', header: 'Student', render: (t) => (<div><p className="font-medium text-slate-900">{t.student_name}</p><p className="text-xs text-slate-500">{t.register_number}</p></div>) },
              { key: 't', header: 'Type', render: (t) => <StatusBadge status={t.transaction_type} /> },
              { key: 'x', header: 'Description', render: (t) => t.description },
              { key: 'p', header: 'Points', align: 'right', render: (t) => <PointsText value={t.points_change} /> }
            ]}
          />
          <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-sm text-slate-500">
            <span>{total} entries - page {page + 1} of {pages}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</Button>
              <Button size="sm" variant="secondary" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</Button>
            </div>
          </div>
        </Card>
      )}
    </>
  );
}
