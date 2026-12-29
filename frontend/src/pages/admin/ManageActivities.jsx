import { useState } from 'react';
import { api } from '../../services/api.js';
import { useFetch } from '../../services/hooks.js';
import { fmtDate } from '../../services/format.js';
import { useToast } from '../../context/ToastContext.jsx';
import { Alert, Badge, Button, Card, DataTable, EmptyState, ErrorBanner, Field, LoadingBlock, Modal, PageHeader, StatusBadge, Tabs } from '../../components/ui.jsx';

const EMPTY_ACT = { activity_name: '', activity_date: '', rule_id: '', description: '' };
const EMPTY_RULE = { activity_type: '', points_value: '', evidence_expected: false, is_active: true };

export default function ManageActivities() {
  const toast = useToast();
  const [tab, setTab] = useState('activities');
  const [actForm, setActForm] = useState(null);   // null = closed
  const [ruleForm, setRuleForm] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const { data, loading, error: loadError, reload } = useFetch(async () => {
    const [activities, rules] = await Promise.all([api.listActivities(), api.listPointRules()]);
    return { activities, rules };
  }, []);

  if (loading) return <LoadingBlock />;
  if (loadError) return <ErrorBanner message={loadError} onRetry={reload} />;
  const { activities, rules } = data;
  const activeRules = rules.filter((r) => r.is_active);

  const save = async (fn, form, setForm, okMsg) => {
    setBusy(true);
    setError('');
    try {
      const res = await fn(form);
      toast.success(res.message || okMsg);
      setForm(null);
      reload();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const saveActivity = () => save(
    (f) => {
      const body = { activity_name: f.activity_name, activity_date: f.activity_date, rule_id: Number(f.rule_id), description: f.description };
      return f.activity_id ? api.updateActivity(f.activity_id, body) : api.createActivity(body);
    }, actForm, setActForm, 'Saved.');

  const saveRule = () => save(
    (f) => {
      const body = { activity_type: f.activity_type, points_value: f.points_value, evidence_expected: f.evidence_expected, is_active: f.is_active };
      return f.rule_id ? api.updatePointRule(f.rule_id, body) : api.createPointRule(body);
    }, ruleForm, setRuleForm, 'Saved.');

  const removeActivity = async (a) => {
    if (!window.confirm(`Delete "${a.activity_name}"? This cannot be undone.`)) return;
    try {
      const res = await api.deleteActivity(a.activity_id);
      toast.success(res.message);
      reload();
    } catch (err) {
      toast.error(err.message);
    }
  };

  return (
    <>
      <PageHeader
        title="Activities & Point Rules"
        subtitle="Point rules decide how many points each activity type earns."
        actions={tab === 'activities'
          ? <Button disabled={activeRules.length === 0} onClick={() => { setError(''); setActForm({ ...EMPTY_ACT, rule_id: activeRules[0]?.rule_id ?? '' }); }}>Add activity</Button>
          : <Button onClick={() => { setError(''); setRuleForm({ ...EMPTY_RULE }); }}>Add point rule</Button>}
      />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'activities', label: `Activities (${activities.length})` }, { value: 'rules', label: `Point rules (${rules.length})` }]} />

      {tab === 'activities' ? (
        <Card bodyClassName="p-0">
          <DataTable
            rows={activities}
            rowKey="activity_id"
            empty={<EmptyState title="No activities yet" text={activeRules.length ? 'Add the first activity students can submit.' : 'Create a point rule first, then add activities.'} />}
            columns={[
              { key: 'n', header: 'Activity', render: (a) => <span className="font-medium text-slate-900">{a.activity_name}</span> },
              { key: 't', header: 'Type', render: (a) => <Badge tone="brand">{a.activity_type}</Badge> },
              { key: 'd', header: 'Date', render: (a) => fmtDate(a.activity_date) },
              { key: 'p', header: 'Points', align: 'right', render: (a) => a.points_value },
              { key: 'a', header: '', align: 'right', render: (a) => (
                <div className="flex justify-end gap-2">
                  <Button size="sm" variant="secondary" onClick={() => { setError(''); setActForm({ activity_id: a.activity_id, activity_name: a.activity_name, activity_date: a.activity_date, rule_id: a.rule_id, description: a.description || '' }); }}>Edit</Button>
                  <Button size="sm" variant="ghost" onClick={() => removeActivity(a)}>Delete</Button>
                </div>) }
            ]}
          />
        </Card>
      ) : (
        <Card bodyClassName="p-0">
          <DataTable
            rows={rules}
            rowKey="rule_id"
            empty={<EmptyState title="No point rules yet" />}
            columns={[
              { key: 't', header: 'Activity type', render: (r) => <span className="font-medium text-slate-900">{r.activity_type}</span> },
              { key: 'p', header: 'Points', align: 'right', render: (r) => <span className="font-semibold">{r.points_value}</span> },
              { key: 'e', header: 'Evidence expected', render: (r) => (r.evidence_expected ? <Badge tone="amber">Yes</Badge> : <span className="text-slate-400">No</span>) },
              { key: 's', header: 'Status', render: (r) => <StatusBadge status={r.is_active ? 'ACTIVE' : 'INACTIVE'} /> },
              { key: 'a', header: '', align: 'right', render: (r) => <Button size="sm" variant="secondary" onClick={() => { setError(''); setRuleForm({ ...r, points_value: String(r.points_value) }); }}>Edit</Button> }
            ]}
          />
        </Card>
      )}

      <Modal open={!!actForm} title={actForm?.activity_id ? 'Edit activity' : 'Add activity'} onClose={() => setActForm(null)}
        footer={<><Button variant="secondary" onClick={() => setActForm(null)}>Cancel</Button><Button loading={busy} onClick={saveActivity}>Save</Button></>}>
        {actForm && (
          <div className="space-y-4">
            {error && <Alert tone="error">{error}</Alert>}
            <Field label="Activity name" htmlFor="an" required><input id="an" className="input" value={actForm.activity_name} onChange={(e) => setActForm({ ...actForm, activity_name: e.target.value })} /></Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Date" htmlFor="ad" required><input id="ad" type="date" className="input" value={actForm.activity_date} onChange={(e) => setActForm({ ...actForm, activity_date: e.target.value })} /></Field>
              <Field label="Point rule" htmlFor="ar" required>
                <select id="ar" className="input" value={actForm.rule_id} onChange={(e) => setActForm({ ...actForm, rule_id: e.target.value })}>
                  {activeRules.map((r) => <option key={r.rule_id} value={r.rule_id}>{r.activity_type} ({r.points_value} pts)</option>)}
                </select>
              </Field>
            </div>
            <Field label="Description" htmlFor="adesc"><textarea id="adesc" rows={3} className="input" value={actForm.description} onChange={(e) => setActForm({ ...actForm, description: e.target.value })} /></Field>
          </div>
        )}
      </Modal>

      <Modal open={!!ruleForm} title={ruleForm?.rule_id ? 'Edit point rule' : 'Add point rule'} onClose={() => setRuleForm(null)}
        footer={<><Button variant="secondary" onClick={() => setRuleForm(null)}>Cancel</Button><Button loading={busy} onClick={saveRule}>Save</Button></>}>
        {ruleForm && (
          <div className="space-y-4">
            {error && <Alert tone="error">{error}</Alert>}
            <Field label="Activity type" htmlFor="rt" required><input id="rt" className="input" value={ruleForm.activity_type} onChange={(e) => setRuleForm({ ...ruleForm, activity_type: e.target.value })} /></Field>
            <Field label="Points awarded" htmlFor="rp" hint="Whole number, zero or more." required>
              <input id="rp" inputMode="numeric" className="input" value={ruleForm.points_value} onChange={(e) => setRuleForm({ ...ruleForm, points_value: e.target.value })} />
            </Field>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={ruleForm.evidence_expected} onChange={(e) => setRuleForm({ ...ruleForm, evidence_expected: e.target.checked })} />
              Supporting evidence is normally expected for this type
            </label>
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input type="checkbox" checked={ruleForm.is_active} onChange={(e) => setRuleForm({ ...ruleForm, is_active: e.target.checked })} />
              Active (students can submit activities of this type)
            </label>
          </div>
        )}
      </Modal>
    </>
  );
}
