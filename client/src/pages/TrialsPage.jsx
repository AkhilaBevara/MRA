import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Bot, ExternalLink, Search } from 'lucide-react';
import api from '../api/client';
import LoadingSkeleton from '../components/LoadingSkeleton';

export default function TrialsPage() {
  const navigate = useNavigate();
  const [filters, setFilters] = useState({
    condition: '',
    drug: '',
    status: 'all',
    phase: 'all',
    location: '',
  });
  const [trials, setTrials] = useState([]);
  const [loading, setLoading] = useState(false);

  const handleSearch = async (e) => {
    e?.preventDefault();
    setLoading(true);
    try {
      const res = await api.get('/research/trials', { params: filters });
      setTrials(res.data.trials || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Clinical trials search failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Clinical Trials Search</h1>
        <p className="text-sm text-slate-500">Powered by ClinicalTrials.gov API v2</p>
      </div>

      <form
        onSubmit={handleSearch}
        className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
      >
        <input
          type="text"
          placeholder="Condition (e.g. Diabetes)"
          value={filters.condition}
          onChange={(e) => setFilters({ ...filters, condition: e.target.value })}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
        />
        <input
          type="text"
          placeholder="Drug / Intervention"
          value={filters.drug}
          onChange={(e) => setFilters({ ...filters, drug: e.target.value })}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
        />
        <select
          value={filters.status}
          onChange={(e) => setFilters({ ...filters, status: e.target.value })}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
        >
          <option value="all">All Statuses</option>
          <option value="RECRUITING">Recruiting</option>
          <option value="COMPLETED">Completed</option>
          <option value="ACTIVE_NOT_RECRUITING">Active, not recruiting</option>
        </select>
        <input
          type="text"
          placeholder="Country / Location"
          value={filters.location}
          onChange={(e) => setFilters({ ...filters, location: e.target.value })}
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
        />
        <button
          type="submit"
          className="flex items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
        >
          <Search className="h-4 w-4" /> Search
        </button>
      </form>

      {loading && <LoadingSkeleton rows={4} />}

      {!loading && trials.length > 0 && (
        <div className="space-y-4">
          {trials.map((t) => (
            <div
              key={t.nctId}
              className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded bg-teal-100 px-2 py-0.5 text-xs font-semibold text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                  {t.nctId} &bull; {t.status}
                </span>
                <span className="text-xs text-slate-500">
                  Phase: {t.phase} &bull; Sponsor: {t.sponsor}
                </span>
              </div>
              <h3 className="font-bold text-base">{t.title}</h3>
              <p className="text-sm text-slate-700 dark:text-slate-300 line-clamp-3">{t.summary}</p>
              <div className="flex flex-wrap gap-3 pt-1">
                <a
                  href={t.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs font-medium text-teal-600 hover:underline"
                >
                  ClinicalTrials.gov <ExternalLink className="h-3 w-3" />
                </a>
                <button
                  onClick={() =>
                    navigate('/chat', {
                      state: {
                        attachedContext: { type: 'trial', label: t.nctId, data: t },
                      },
                    })
                  }
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-teal-600 dark:text-slate-400"
                >
                  <Bot className="h-3.5 w-3.5" /> Ask AI About Trial
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
