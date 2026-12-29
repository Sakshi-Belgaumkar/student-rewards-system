import { Link } from 'react-router-dom';
import { api } from '../services/api.js';
import { useFetch } from '../services/hooks.js';
import { fmtDateTime, fmtNum } from '../services/format.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Button, Card, DataTable, EmptyState, ErrorBanner, LoadingBlock, PageHeader, PointsText, StatCard, StatusBadge } from '../components/ui.jsx';

export default function Dashboard() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useFetch(async () => {
    const [wallet, recent, submissions] = await Promise.all([api.wallet(), api.myTransactions({ limit: 5 }), api.mySubmissions()]);
    return { wallet, recent, submissions };
  }, []);

  if (loading) return <LoadingBlock />;
  if (error) return <ErrorBanner message={error} onRetry={reload} />;
  const { wallet, recent, submissions } = data;
  const pending = submissions.filter((s) => s.status === 'PENDING').length;

  return (
    <>
      <PageHeader
        title={`Welcome back, ${user.full_name.split(' ')[0]}`}
        subtitle="Here is a summary of your points and activity."
        actions={<><Link to="/activities"><Button variant="secondary">Submit an activity</Button></Link><Link to="/rewards"><Button>Browse rewards</Button></Link></>}
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Available balance" value={`${fmtNum(wallet.available_balance)} pts`} tone="brand" hint="Ready to redeem" />
        <StatCard label="Points earned" value={fmtNum(wallet.total_earned)} tone="green" hint="From approved activities" />
        <StatCard label="Points redeemed" value={fmtNum(wallet.total_redeemed)} tone="rose" hint="Spent on rewards" />
        <StatCard label="Awaiting verification" value={pending} tone="amber" hint={pending === 1 ? '1 submission pending' : `${pending} submissions pending`} />
      </div>

      <Card title="Recent transactions" className="mt-6" bodyClassName="p-0"
        actions={<Link to="/wallet" className="text-sm font-medium text-brand-700 hover:underline">View all</Link>}>
        <DataTable
          rows={recent}
          rowKey="transaction_id"
          empty={<EmptyState title="No transactions yet" text="Submit an activity. Once an administrator approves it, your points appear here." />}
          columns={[
            { key: 'type', header: 'Type', render: (r) => <StatusBadge status={r.transaction_type} /> },
            { key: 'description', header: 'Description' },
            { key: 'points', header: 'Points', align: 'right', render: (r) => <PointsText value={r.points_change} /> },
            { key: 'date', header: 'Date', render: (r) => <span className="text-slate-500">{fmtDateTime(r.transaction_date)}</span> }
          ]}
        />
      </Card>
    </>
  );
}
