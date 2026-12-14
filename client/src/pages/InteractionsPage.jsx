import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, ShieldAlert, ShieldCheck, Sparkles, Trash2 } from 'lucide-react';
import api from '../api/client';
import LoadingSkeleton from '../components/LoadingSkeleton';

const SEVERITY_COLORS = {
  Major: 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300',
  Moderate: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300',
  Minor: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
  None: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300',
  Unknown: 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-300',
};

function getPairVerdict(item) {
  if (item.verdict === 'Safe' || item.verdict === 'Risky') return item.verdict;
  if (item.severity === 'None' || item.severity === 'Minor') return 'Safe';
  return 'Risky';
}

function VerdictBadge({ verdict, large = false }) {
  const isSafe = verdict === 'Safe';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-bold uppercase tracking-wide ${
        large ? 'px-3.5 py-1 text-xs' : 'px-2.5 py-0.5 text-[11px]'
      } ${
        isSafe
          ? 'bg-emerald-600 text-white dark:bg-emerald-500'
          : 'bg-rose-600 text-white dark:bg-rose-500'
      }`}
    >
      {isSafe ? <ShieldCheck className="h-3.5 w-3.5" /> : <ShieldAlert className="h-3.5 w-3.5" />}
      {isSafe ? 'Safe' : 'Risky'}
    </span>
  );
}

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

  const overallVerdict =
    result?.overallVerdict ||
    (result?.interactions?.some((i) => getPairVerdict(i) === 'Risky') ? 'Risky' : 'Safe');

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Drug Interaction Checker</h1>
        <p className="text-sm text-slate-500">
          Add 2–10 medications to predict if the combination is Safe or Risky in plain language.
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
          <div
            className={`rounded-xl border p-5 space-y-2 ${
              overallVerdict === 'Safe'
                ? 'border-emerald-300 bg-emerald-50 text-emerald-950 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-100'
                : 'border-rose-300 bg-rose-50 text-rose-950 dark:border-rose-800 dark:bg-rose-950/30 dark:text-rose-100'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <VerdictBadge verdict={overallVerdict} large />
                <h2 className="text-base font-bold">
                  {overallVerdict === 'Safe'
                    ? 'Generally Safe Combination'
                    : 'Potential Risk Detected — Use Caution'}
                </h2>
              </div>
              <span className="text-xs opacity-75">
                {result.drugs?.join(' + ')}
              </span>
            </div>
            <p className="text-sm leading-relaxed">{result.summary}</p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {result.interactions?.map((item, i) => {
              const pairVerdict = getPairVerdict(item);
              const isSafe = pairVerdict === 'Safe';
              return (
                <div
                  key={i}
                  className={`rounded-xl border bg-white p-5 dark:bg-slate-900 space-y-3 ${
                    isSafe
                      ? 'border-emerald-200 dark:border-emerald-900/60'
                      : 'border-rose-200 dark:border-rose-900/60'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3 dark:border-slate-800">
                    <h3 className="font-bold text-base">
                      {item.drugA} + {item.drugB}
                    </h3>
                    <div className="flex items-center gap-2">
                      <VerdictBadge verdict={pairVerdict} />
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          SEVERITY_COLORS[item.severity] || SEVERITY_COLORS.Unknown
                        }`}
                      >
                        {item.severity}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2 text-sm">
                    <p className="text-slate-700 dark:text-slate-200 leading-relaxed">
                      <strong className="text-slate-900 dark:text-white">What happens: </strong>
                      {item.explanation}
                    </p>
                    {item.mechanism && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        <strong>Why it happens: </strong>
                        {item.mechanism}
                      </p>
                    )}
                    {item.management && (
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        <strong>What to do: </strong>
                        {item.management}
                      </p>
                    )}
                  </div>

                  <div className="pt-1 text-[11px] text-slate-400">
                    Source: {item.source} {item.aiDerived && '• Educational AI prediction'}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {history.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-semibold mb-3">Recent Interaction Checks</h2>
          <div className="space-y-2">
            {history.map((h) => {
              const histVerdict =
                h.overallVerdict ||
                (h.interactions?.some((i) => getPairVerdict(i) === 'Risky') ? 'Risky' : 'Safe');
              return (
                <button
                  key={h._id}
                  onClick={() => setResult(h)}
                  className="flex w-full items-center justify-between rounded-lg border border-slate-100 px-3 py-2 text-left text-sm hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"
                >
                  <div className="flex items-center gap-2.5">
                    <VerdictBadge verdict={histVerdict} />
                    <span className="font-medium">{h.drugs.join(' + ')}</span>
                  </div>
                  <span className="text-xs text-slate-400">
                    {new Date(h.createdAt).toLocaleDateString()}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
