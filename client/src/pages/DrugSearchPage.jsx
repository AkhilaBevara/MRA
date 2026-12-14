import { useEffect, useState } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import toast from 'react-hot-toast';
import { Bot, Search, Sparkles } from 'lucide-react';
import api from '../api/client';
import LoadingSkeleton from '../components/LoadingSkeleton';

const TABS = [
  { id: 'indicationsAndUsage', label: 'Indications' },
  { id: 'dosageAndAdministration', label: 'Dosage' },
  { id: 'warnings', label: 'Warnings' },
  { id: 'contraindications', label: 'Contraindications' },
  { id: 'adverseReactions', label: 'Side Effects' },
  { id: 'drugInteractions', label: 'Interactions' },
  { id: 'pregnancyAndLactation', label: 'Pregnancy & Lactation' },
  { id: 'storageAndHandling', label: 'Storage' },
];

const mdComponents = {
  p: ({ children }) => <p className="mb-2.5 last:mb-0 leading-relaxed">{children}</p>,
  ul: ({ children }) => <ul className="list-disc pl-5 mb-2.5 space-y-1">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal pl-5 mb-2.5 space-y-1">{children}</ol>,
  li: ({ children }) => <li className="leading-relaxed">{children}</li>,
  strong: ({ children }) => <strong className="font-semibold text-slate-900 dark:text-white">{children}</strong>,
};

export default function DrugSearchPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [query, setQuery] = useState(searchParams.get('q') || '');
  const [suggestions, setSuggestions] = useState([]);
  const [results, setResults] = useState([]);
  const [selected, setSelected] = useState(null);
  const [related, setRelated] = useState([]);
  const [activeTab, setActiveTab] = useState('indicationsAndUsage');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (query.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    const t = setTimeout(() => {
      api
        .get('/drugs/autocomplete', { params: { q: query } })
        .then((res) => setSuggestions(res.data.suggestions || []))
        .catch(() => {});
    }, 300);
    return () => clearTimeout(t);
  }, [query]);

  const handleSearch = async (term = query) => {
    if (!term.trim()) return;
    setSuggestions([]);
    setLoading(true);
    setSelected(null);
    try {
      const res = await api.get('/drugs/search', { params: { q: term } });
      setResults(res.data.drugs || []);
      if (res.data.drugs?.[0]) {
        selectDrug(res.data.drugs[0]);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Drug search failed');
    } finally {
      setLoading(false);
    }
  };

  const selectDrug = async (drug) => {
    setSelected(drug);
    if (drug.relatedDrugs?.length) {
      setRelated(drug.relatedDrugs.map((name, i) => ({ rxcui: `ai-${i}`, name })));
      return;
    }
    try {
      const name = drug.genericNames?.[0] || drug.brandNames?.[0];
      if (name) {
        const res = await api.get(`/drugs/${encodeURIComponent(name)}`);
        setRelated(res.data.related || []);
      }
    } catch {
      setRelated([]);
    }
  };

  const askAiAboutDrug = () => {
    if (!selected) return;
    const name = selected.brandNames?.[0] || selected.genericNames?.[0] || 'Drug';
    navigate('/chat', {
      state: {
        attachedContext: {
          type: 'drug',
          label: name,
          data: {
            brandNames: selected.brandNames,
            genericNames: selected.genericNames,
            indications: selected.indicationsAndUsage?.slice(0, 1200),
            warnings: selected.warnings?.slice(0, 1200),
          },
        },
      },
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Drug Database Search</h1>
        <p className="text-sm text-slate-500">
          Powered by Groq AI Educational Overview &bull; Cross-checked with openFDA labels
        </p>
      </div>

      <div className="relative max-w-2xl">
        <div className="flex gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            placeholder="Search brand or generic name (e.g. Metformin, Lipitor, Paracetamol)..."
            className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
          <button
            onClick={() => handleSearch()}
            className="flex items-center gap-2 rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
          >
            <Search className="h-4 w-4" /> Search
          </button>
        </div>

        {suggestions.length > 0 && (
          <ul className="absolute z-20 mt-1 w-full rounded-lg border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900">
            {suggestions.map((s) => (
              <li
                key={s.rxcui + s.name}
                onClick={() => {
                  setQuery(s.name);
                  handleSearch(s.name);
                }}
                className="cursor-pointer px-4 py-2 text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {s.name}
              </li>
            ))}
          </ul>
        )}
      </div>

      {loading && <LoadingSkeleton rows={4} />}

      {!loading && selected && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4 dark:border-slate-800">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold">
                    {selected.brandNames?.[0] || selected.genericNames?.[0]}
                  </h2>
                  {selected.aiGenerated && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-teal-100 px-2.5 py-0.5 text-xs font-semibold text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                      <Sparkles className="h-3 w-3" /> Groq AI Summary
                    </span>
                  )}
                </div>
                <p className="text-sm text-slate-500">
                  Generic: {selected.genericNames?.join(', ') || 'N/A'} &bull;{' '}
                  {selected.aiGenerated
                    ? 'Source: Groq AI (Educational)'
                    : `Manufacturer: ${selected.manufacturer}`}
                </p>
              </div>
              <button
                onClick={askAiAboutDrug}
                className="flex items-center gap-1.5 rounded-lg border border-teal-600 px-3 py-1.5 text-xs font-medium text-teal-600 hover:bg-teal-50 dark:hover:bg-teal-950"
              >
                <Bot className="h-4 w-4" /> Ask AI About This Drug
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-2 border-b border-slate-200 pb-3 dark:border-slate-800">
              {TABS.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setActiveTab(t.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                    activeTab === t.id
                      ? 'bg-teal-600 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="mt-4 max-h-[420px] overflow-y-auto text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              <ReactMarkdown remarkPlugins={[remarkGfm]} components={mdComponents}>
                {selected[activeTab] || 'No information available.'}
              </ReactMarkdown>
            </div>
          </div>

          <div className="space-y-4">
            {results.length > 1 && (
              <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <h3 className="font-semibold text-sm mb-2">Sources &amp; Labels ({results.length})</h3>
                <div className="space-y-1.5 max-h-60 overflow-y-auto">
                  {results.map((r, i) => (
                    <button
                      key={r.id || i}
                      onClick={() => selectDrug(r)}
                      className={`w-full text-left rounded-lg px-3 py-2 text-xs ${
                        selected.id === r.id
                          ? 'bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-300'
                          : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <div className="font-medium flex items-center gap-1.5">
                        {r.aiGenerated && <Sparkles className="h-3 w-3 text-teal-600 shrink-0" />}
                        <span>{r.brandNames?.[0] || r.genericNames?.[0]}</span>
                      </div>
                      <div className="text-slate-500 truncate">
                        {r.aiGenerated ? 'Groq AI Educational Summary' : r.manufacturer}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {related.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                <h3 className="font-semibold text-sm mb-2">Related Drugs</h3>
                <div className="flex flex-wrap gap-2">
                  {related.map((rel) => (
                    <button
                      key={rel.rxcui + rel.name}
                      onClick={() => {
                        setQuery(rel.name);
                        handleSearch(rel.name);
                      }}
                      className="rounded-full bg-slate-100 px-3 py-1 text-xs hover:bg-teal-100 dark:bg-slate-800 dark:hover:bg-teal-900"
                    >
                      {rel.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
