import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ExternalLink, Search } from 'lucide-react';
import api from '../api/client';
import LoadingSkeleton from '../components/LoadingSkeleton';
import MedicalDisclaimer from '../components/MedicalDisclaimer';

export default function DiseasesPage() {
  const [query, setQuery] = useState('');
  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(false);

  const handleSearch = async (e) => {
    e?.preventDefault();
    if (!query.trim()) return;
    setLoading(true);
    try {
      const res = await api.get('/research/diseases', { params: { q: query } });
      setTopics(res.data.topics || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'MedlinePlus lookup failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Disease &amp; Symptom Information</h1>
        <p className="text-sm text-slate-500">Educational health topics via MedlinePlus</p>
      </div>

      <MedicalDisclaimer
        compact
        customText="Educational information only. Never use this tool to self-diagnose or diagnose a patient."
      />

      <form onSubmit={handleSearch} className="flex max-w-2xl gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search condition or symptom (e.g. Hypertension, Asthma)..."
          className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
        />
        <button
          type="submit"
          className="flex items-center gap-2 rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
        >
          <Search className="h-4 w-4" /> Search
        </button>
      </form>

      {loading && <LoadingSkeleton rows={3} />}

      {!loading && topics.length > 0 && (
        <div className="space-y-4">
          {topics.map((t, i) => (
            <div
              key={i}
              className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-2"
            >
              <h3 className="text-lg font-bold">{t.title}</h3>
              {t.altNames && <p className="text-xs text-slate-500">Also called: {t.altNames}</p>}
              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">{t.summary}</p>
              <div className="flex flex-wrap gap-4 pt-2 text-xs font-medium">
                {t.url && (
                  <a
                    href={t.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-teal-600 hover:underline"
                  >
                    Read full MedlinePlus article <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                <Link to={`/?q=${encodeURIComponent(t.title)}`} className="text-slate-600 hover:underline dark:text-slate-400">
                  Search related drugs &rarr;
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
