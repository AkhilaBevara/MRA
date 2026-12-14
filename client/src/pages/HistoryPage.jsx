import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import api from '../api/client';

export default function HistoryPage() {
  const [history, setHistory] = useState([]);
  const [byType, setByType] = useState([]);
  const [filter, setFilter] = useState('all');

  const load = async (type = filter) => {
    const res = await api.get('/analytics/history', { params: { type } });
    setHistory(res.data.history || []);
    setByType(res.data.byType || []);
  };

  useEffect(() => {
    load();
  }, [filter]);

  const remove = async (id) => {
    await api.delete(`/analytics/history/${id}`);
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Search &amp; Activity History</h1>
          <p className="text-sm text-slate-500">Your personal research log</p>
        </div>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        >
          <option value="all">All Types</option>
          <option value="drug">Drugs</option>
          <option value="paper">Papers</option>
          <option value="trial">Trials</option>
          <option value="disease">Diseases</option>
          <option value="interaction">Interactions</option>
          <option value="prescription">Prescriptions</option>
        </select>
      </div>

      {byType.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-semibold mb-3 text-sm">Activity by Category</h2>
          <div className="h-52">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={byType}>
                <XAxis dataKey="_id" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="count" fill="#0d9488" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 divide-y dark:divide-slate-800">
        {history.length === 0 && <p className="p-6 text-sm text-slate-400">No history entries found.</p>}
        {history.map((h) => (
          <div key={h._id} className="flex items-center justify-between px-4 py-3 text-sm">
            <div>
              <span className="mr-2 rounded bg-slate-100 px-2 py-0.5 text-xs uppercase dark:bg-slate-800">
                {h.type}
              </span>
              <span className="font-medium">{h.query}</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-400">{new Date(h.createdAt).toLocaleString()}</span>
              <button onClick={() => remove(h._id)} className="text-slate-400 hover:text-rose-600">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
