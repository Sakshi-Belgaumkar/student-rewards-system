import { useNavigate } from 'react-router-dom';
import { api } from '../../services/api.js';
import { useFetch } from '../../services/hooks.js';
import { fmtDateTime, fmtNum } from '../../services/format.js';
import { Card, DataTable, EmptyState, ErrorBanner, LoadingBlock, PageHeader, PointsText, StatCard, StatusBadge } from '../../components/ui.jsx';

export default function AdminDashboard() {
  const navigate = useNavigate();
  const { data, loading, error, reload } = useFetch(() => api.dashboard(), []);
  if (loading) return <LoadingBlock />;
  if (error) return <ErrorBanner message={error} onRetry={reload} />;

  const d = data;
  const max = Math.max(1, ...d.points_by_activity_type.map((p) => p.points));

  return (
    <>
      <PageHeader title="Administrator Dashboard" subtitle="Overview of activity, points and items that need your attention." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Pending verification" value={d.pending_submissions} tone="amber" hint="Submissions awaiting review" onClick={() => navigate('/admin/submissions')} />
        <StatCard label="Open alerts" value={d.open_alerts} tone={d.open_alerts ? 'rose' : 'green'} hint="Soft-rule warnings to review" onClick={() => navigate('/admin/alerts')} />
        <StatCard label="Students" value={d.students.total} tone="brand" hint={`${d.students.active} active`} onClick={() => navigate('/admin/students')} />
        <StatCard label="Active rewards" value={d.rewards.active} tone="slate" hint={`${d.rewards.out_of_stock} out of stock`} onClick={() => navigate('/admin/rewards')} />
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <StatCard label="Points awarded" value={fmtNum(d.points.awarded)} tone="green" />
        <StatCard label="Points redeemed" value={fmtNum(d.points.redeemed)} tone="rose" />
        <StatCard label="Points in circulation" value={fmtNum(d.points.in_circulation)} tone="brand" hint="Sum of all student balances" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card title="Points awarded by activity type">
          {d.points_by_activity_type.length === 0 ? (
            <EmptyState title="No awards yet" text="Approve a submission to see the distribution." />
          ) : (
            <ul className="space-y-3">
              {d.points_by_activity_type.map((p) => (
                <li key={p.activity_type}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span className="font-medium text-slate-700">{p.activity_type}</span>
                    <span className="text-slate-500">{fmtNum(p.points)} pts ({p.awards} {p.awards === 1 ? 'award' : 'awards'})</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100">
                    <div className="h-2 rounded-full bg-brand-500" style={{ width: `${Math.round((p.points / max) * 100)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Latest ledger entries" bodyClassName="p-0">
          <DataTable
            rows={d.recent_transactions}
            rowKey="transaction_id"
            empty={<EmptyState title="No transactions yet" />}
            columns={[
              { key: 's', header: 'Student', render: (t) => <span className="font-medium text-slate-900">{t.student_name}</span> },
              { key: 't', header: 'Type', render: (t) => <StatusBadge status={t.transaction_type} /> },
              { key: 'p', header: 'Points', align: 'right', render: (t) => <PointsText value={t.points_change} /> },
              { key: 'd', header: 'When', render: (t) => <span className="text-slate-500">{fmtDateTime(t.transaction_date)}</span> }
            ]}
          />
        </Card>
      </div>
    </>
  );
}
