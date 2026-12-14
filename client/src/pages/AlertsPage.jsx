import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Bell, CheckCheck, Plus, Trash2 } from 'lucide-react';
import api from '../api/client';

export default function AlertsPage() {
  const [alerts, setAlerts] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [topic, setTopic] = useState('');
  const [emailDigest, setEmailDigest] = useState(false);

  const load = async () => {
    const [aRes, nRes] = await Promise.all([api.get('/alerts'), api.get('/alerts/notifications')]);
    setAlerts(aRes.data.alerts || []);
    setNotifications(nRes.data.notifications || []);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const createAlert = async (e) => {
    e.preventDefault();
    if (!topic.trim()) return;
    await api.post('/alerts', { topic, emailDigest });
    setTopic('');
    toast.success('Topic alert saved');
    load();
  };

  const toggleAlert = async (id) => {
    await api.patch(`/alerts/${id}/toggle`);
    load();
  };

  const deleteAlert = async (id) => {
    await api.delete(`/alerts/${id}`);
    load();
  };

  const markAllRead = async () => {
    await api.patch('/alerts/notifications/all/read');
    load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Saved-Topic Paper Alerts</h1>
        <p className="text-sm text-slate-500">Daily PubMed checks for new research matching your topics</p>
      </div>

      <form
        onSubmit={createAlert}
        className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 flex flex-wrap items-center gap-3"
      >
        <input
          type="text"
          value={topic}
          onChange={(e) => setTopic(e.target.value)}
          placeholder="Topic keyword (e.g. CRISPR sickle cell)"
          className="flex-1 min-w-[220px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
        />
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={emailDigest}
            onChange={(e) => setEmailDigest(e.target.checked)}
          />
          Email digest
        </label>
        <button
          type="submit"
          className="flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
        >
          <Plus className="h-4 w-4" /> Save Alert
        </button>
      </form>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-3">
          <h2 className="font-bold">Your Saved Alerts</h2>
          {alerts.length === 0 && <p className="text-sm text-slate-400">No saved alerts yet.</p>}
          {alerts.map((a) => (
            <div key={a._id} className="flex items-center justify-between border-b pb-2 dark:border-slate-800">
              <div>
                <p className="font-medium text-sm">{a.topic}</p>
                <p className="text-xs text-slate-400">
                  {a.active ? 'Active' : 'Paused'} &bull; {a.emailDigest ? 'Email ON' : 'In-app only'}
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => toggleAlert(a._id)}
                  className="text-xs rounded border px-2 py-1 dark:border-slate-700"
                >
                  {a.active ? 'Pause' : 'Resume'}
                </button>
                <button onClick={() => deleteAlert(a._id)} className="text-slate-400 hover:text-rose-600">
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-bold flex items-center gap-2">
              <Bell className="h-4 w-4" /> Notifications
            </h2>
            <button onClick={markAllRead} className="text-xs text-teal-600 hover:underline flex items-center gap-1">
              <CheckCheck className="h-3.5 w-3.5" /> Mark all read
            </button>
          </div>
          {notifications.length === 0 && <p className="text-sm text-slate-400">No notifications yet.</p>}
          {notifications.map((n) => (
            <div
              key={n._id}
              className={`rounded-lg p-3 text-sm ${
                n.read ? 'bg-slate-50 dark:bg-slate-800/50' : 'bg-teal-50 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-800'
              }`}
            >
              <p className="font-semibold">{n.title}</p>
              <p className="text-xs text-slate-500">{n.message}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
