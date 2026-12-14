import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Trash2, Sparkles } from 'lucide-react';
import api from '../api/client';
import LoadingSkeleton from '../components/LoadingSkeleton';

const SEVERITY_COLORS = {
  Major: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300',
  Moderate: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  Minor: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
  Unknown: 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300',
};

export default function InteractionsPage() {
  const [drugs, setDrugs] = useState(['', '']);
  const [result, setResult] = useState(null);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(false);

  const loadHistory = () => {
    api
      .get('/interactions/history')
      .then((res) => setHistory(res.data.history || []))
      .catch(() => {});
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const addDrug = () => {
    if (drugs.length < 10) setDrugs([...drugs, '']);
  };

  const removeDrug = (idx) => {
    if (drugs.length > 2) setDrugs(drugs.filter((_, i) => i !== idx));
  };

  const handleCheck = async () => {
    const clean = drugs.map((d) => d.trim()).filter(Boolean);
    if (clean.length < 2) {
      return toast.error('Enter at least 2 drugs');
    }
    setLoading(true);
    try {
      const res = await api.post('/interactions/check', { drugs: clean });
      setResult(res.data.check);
      loadHistory();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Interaction check failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Drug Interaction Checker</h1>
        <p className="text-sm text-slate-500">
          Add 2–10 medications. Cross-checks openFDA labels with Claude AI.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {drugs.map((d, idx) => (
            <div key={idx} className="flex gap-2">
              <input
                type="text"
                value={d}
                onChange={(e) => {
                  const copy = [...drugs];
                  copy[idx] = e.target.value;
                  setDrugs(copy);
                }}
                placeholder={`Drug ${idx + 1} (e.g. Warfarin)`}
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
              {drugs.length > 2 && (
                <button
                  onClick={() => removeDrug(idx)}
                  className="rounded-lg p-2 text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-3">
          {drugs.length < 10 && (
            <button
              onClick={addDrug}
              className="flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800"
            >
              <Plus className="h-4 w-4" /> Add Drug
            </button>
          )}
          <button
            onClick={handleCheck}
            disabled={loading}
            className="flex items-center gap-2 rounded-lg bg-teal-600 px-5 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
          >
            <Sparkles className="h-4 w-4" />
            {loading ? 'Analyzing...' : 'Check Interactions'}
          </button>
        </div>
      </div>

      {loading && <LoadingSkeleton rows={3} />}

      {!loading && result && (
        <div className="space-y-4">
          <div className="rounded-xl border border-teal-200 bg-teal-50/50 p-4 text-sm dark:border-teal-900 dark:bg-teal-950/30">
            <strong>Summary:</strong> {result.summary}
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {result.interactions?.map((item, i) => (
              <div
                key={i}
                className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold">
                    {item.drugA} + {item.drugB}
                  </h3>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      SEVERITY_COLORS[item.severity] || SEVERITY_COLORS.Unknown
                    }`}
                  >
                    {item.severity}
                  </span>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300">{item.explanation}</p>
                {item.mechanism && (
                  <p className="text-xs text-slate-500">
                    <strong>Mechanism:</strong> {item.mechanism}
                  </p>
                )}
                {item.management && (
                  <p className="text-xs text-slate-500">
                    <strong>Monitoring:</strong> {item.management}
                  </p>
                )}
                <div className="pt-1 text-[11px] text-slate-400">
                  Source: {item.source} {item.aiDerived && '• AI-derived educational summary'}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {history.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-semibold mb-3">Recent Interaction Checks</h2>
          <div className="space-y-2">
            {history.map((h) => (
              <button
                key={h._id}
                onClick={() => setResult(h)}
                className="flex w-full items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-left text-sm hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
              >
                <span className="font-medium">{h.drugs.join(' + ')}</span>
                <span className="text-xs text-slate-400">
                  {new Date(h.createdAt).toLocaleDateString()}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
