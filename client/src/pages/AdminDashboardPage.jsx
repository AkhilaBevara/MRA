import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';
import api from '../api/client';
import LoadingSkeleton from '../components/LoadingSkeleton';

export default function AdminDashboardPage() {
  const [analytics, setAnalytics] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    try {
      const [aRes, uRes] = await Promise.all([api.get('/analytics/admin'), api.get('/auth/users')]);
      setAnalytics(aRes.data.analytics);
      setUsers(uRes.data.users || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load admin analytics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const updateUser = async (id, patch) => {
    await api.patch(`/auth/users/${id}`, patch);
    toast.success('User updated');
    load();
  };

  const deleteUser = async (id) => {
    await api.delete(`/auth/users/${id}`);
    toast.success('User deleted');
    load();
  };

  if (loading) return <LoadingSkeleton rows={5} />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Admin Analytics &amp; User Management</h1>
        <p className="text-sm text-slate-500">Platform usage, external API health, and role management</p>
      </div>

      {analytics && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs text-slate-500">Total Users</p>
              <p className="text-2xl font-bold">{users.length}</p>
            </div>
            <div className="rounded-xl border bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs text-slate-500">Prescription Analyses</p>
              <p className="text-2xl font-bold">{analytics.prescriptionCount}</p>
            </div>
            <div className="rounded-xl border bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs text-slate-500">API Cache Hit Rate</p>
              <p className="text-2xl font-bold text-teal-600">{analytics.apiHealth.cacheHitRate}%</p>
            </div>
            <div className="rounded-xl border bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs text-slate-500">External API Error Rate</p>
              <p className="text-2xl font-bold text-rose-600">{analytics.apiHealth.errorRate}%</p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-xl border bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-semibold mb-3 text-sm">Users by Role</h2>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.usersByRole}>
                    <XAxis dataKey="_id" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#0d9488" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="rounded-xl border bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-semibold mb-3 text-sm">Searches Per Day</h2>
              <div className="h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analytics.searchesPerDay}>
                    <XAxis dataKey="_id" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Line type="monotone" dataKey="count" stroke="#0d9488" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      )}

      <div className="rounded-xl border bg-white p-5 dark:border-slate-800 dark:bg-slate-900 overflow-x-auto">
        <h2 className="font-semibold mb-3">User Management</h2>
        <table className="w-full text-sm text-left">
          <thead>
            <tr className="border-b dark:border-slate-800">
              <th className="py-2">Name</th>
              <th className="py-2">Email</th>
              <th className="py-2">Role</th>
              <th className="py-2">Status</th>
              <th className="py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u._id} className="border-b last:border-0 dark:border-slate-800">
                <td className="py-2 font-medium">{u.name}</td>
                <td className="py-2 text-slate-500">{u.email}</td>
                <td className="py-2">
                  <select
                    value={u.role}
                    onChange={(e) => updateUser(u._id, { role: e.target.value })}
                    className="rounded border px-2 py-1 text-xs dark:bg-slate-800 dark:border-slate-700"
                  >
                    <option value="researcher">researcher</option>
                    <option value="doctor">doctor</option>
                    <option value="pharmacist">pharmacist</option>
                    <option value="admin">admin</option>
                  </select>
                </td>
                <td className="py-2">{u.status}</td>
                <td className="py-2 flex gap-2">
                  <button
                    onClick={() =>
                      updateUser(u._id, { status: u.status === 'active' ? 'suspended' : 'active' })
                    }
                    className="rounded border px-2 py-1 text-xs dark:border-slate-700"
                  >
                    {u.status === 'active' ? 'Suspend' : 'Activate'}
                  </button>
                  <button
                    onClick={() => deleteUser(u._id)}
                    className="rounded border border-rose-300 px-2 py-1 text-xs text-rose-600"
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
