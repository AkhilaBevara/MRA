import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Bot, Copy, Download, ExternalLink, Search } from 'lucide-react';
import api from '../api/client';
import LoadingSkeleton from '../components/LoadingSkeleton';

export default function PapersPage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [articleType, setArticleType] = useState('all');
  const [sort, setSort] = useState('relevance');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [papers, setPapers] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [selectedPmids, setSelectedPmids] = useState([]);
  const [citationFormat, setCitationFormat] = useState('apa');
  const [loading, setLoading] = useState(false);

  const search = async (targetPage = 1) => {
    if (!query.trim()) return toast.error('Enter a search topic');
    setLoading(true);
    setPage(targetPage);
    try {
      const res = await api.get('/research/papers', {
        params: { q: query, articleType, sort, dateFrom, dateTo, page: targetPage, limit: 10 },
      });
      setPapers(res.data.papers || []);
      setTotal(res.data.total || 0);
    } catch (err) {
      toast.error(err.response?.data?.message || 'PubMed search failed');
    } finally {
      setLoading(false);
    }
  };

  const toggleSelect = (pmid) => {
    setSelectedPmids((prev) =>
      prev.includes(pmid) ? prev.filter((id) => id !== pmid) : [...prev, pmid]
    );
  };

  const getSelectedPapers = () => papers.filter((p) => selectedPmids.includes(p.pmid));

  const copyCitations = async () => {
    const sel = getSelectedPapers();
    if (!sel.length) return toast.error('Select at least one paper');
    const res = await api.post('/research/citations', {
      papers: sel,
      format: citationFormat,
      download: 'text',
    });
    await navigator.clipboard.writeText(res.data.formatted);
    toast.success(`Copied ${citationFormat.toUpperCase()} citations!`);
  };

  const downloadCitations = async (downloadType) => {
    const sel = getSelectedPapers();
    if (!sel.length) return toast.error('Select at least one paper');
    const res = await api.post(
      '/research/citations',
      { papers: sel, format: citationFormat, download: downloadType },
      { responseType: 'blob' }
    );
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download =
      downloadType === 'pdf'
        ? `citations_${citationFormat}.pdf`
        : `citations_${citationFormat}.${citationFormat === 'bibtex' ? 'bib' : 'txt'}`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Research Paper Search (PubMed)</h1>
        <p className="text-sm text-slate-500">NCBI E-utilities &bull; Export APA, MLA, Vancouver, BibTeX</p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900 space-y-3">
        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && search(1)}
            placeholder="Search PubMed (e.g. GLP-1 agonists heart failure)..."
            className="flex-1 min-w-[220px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
          <button
            onClick={() => search(1)}
            className="flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
          >
            <Search className="h-4 w-4" /> Search
          </button>
        </div>

        <div className="flex flex-wrap gap-3 text-sm">
          <select
            value={articleType}
            onChange={(e) => setArticleType(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="all">All Article Types</option>
            <option value="rct">Randomized Controlled Trial</option>
            <option value="review">Review</option>
            <option value="meta-analysis">Meta-Analysis</option>
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800"
          >
            <option value="relevance">Sort: Relevance</option>
            <option value="date">Sort: Most Recent</option>
          </select>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800"
          />
          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
      </div>

      {selectedPmids.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-300 bg-teal-50 p-3 dark:border-teal-800 dark:bg-teal-950/40">
          <span className="text-sm font-medium">{selectedPmids.length} paper(s) selected</span>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={citationFormat}
              onChange={(e) => setCitationFormat(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="apa">APA</option>
              <option value="mla">MLA</option>
              <option value="vancouver">Vancouver</option>
              <option value="bibtex">BibTeX</option>
            </select>
            <button
              onClick={copyCitations}
              className="flex items-center gap-1 rounded-lg bg-white px-3 py-1 text-xs font-medium border dark:bg-slate-800 dark:border-slate-700"
            >
              <Copy className="h-3.5 w-3.5" /> Copy
            </button>
            <button
              onClick={() => downloadCitations('file')}
              className="flex items-center gap-1 rounded-lg bg-white px-3 py-1 text-xs font-medium border dark:bg-slate-800 dark:border-slate-700"
            >
              <Download className="h-3.5 w-3.5" /> .{citationFormat === 'bibtex' ? 'bib' : 'txt'}
            </button>
            <button
              onClick={() => downloadCitations('pdf')}
              className="flex items-center gap-1 rounded-lg bg-teal-600 px-3 py-1 text-xs font-medium text-white"
            >
              <Download className="h-3.5 w-3.5" /> PDF
            </button>
          </div>
        </div>
      )}

      {loading && <LoadingSkeleton rows={4} />}

      {!loading && papers.length > 0 && (
        <div className="space-y-4">
          <p className="text-xs text-slate-500">
            Showing page {page} of {Math.ceil(total / 10)} ({total} total results)
          </p>
          {papers.map((p) => (
            <div
              key={p.pmid}
              className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-2"
            >
              <div className="flex items-start gap-3">
                <input
                  type="checkbox"
                  checked={selectedPmids.includes(p.pmid)}
                  onChange={() => toggleSelect(p.pmid)}
                  className="mt-1 h-4 w-4 accent-teal-600"
                />
                <div className="flex-1 space-y-1">
                  <h3 className="font-bold text-base">{p.title}</h3>
                  <p className="text-xs text-slate-500">
                    {p.authors?.slice(0, 5).join(', ')} &bull; {p.journal} ({p.year}) &bull; PMID: {p.pmid}
                    {p.doi && ` • DOI: ${p.doi}`}
                  </p>
                  <p className="text-sm text-slate-700 dark:text-slate-300 line-clamp-4">{p.abstract}</p>
                  <div className="flex flex-wrap gap-3 pt-2">
                    <a
                      href={p.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-teal-600 hover:underline"
                    >
                      View on PubMed <ExternalLink className="h-3 w-3" />
                    </a>
                    <button
                      onClick={() =>
                        navigate('/chat', {
                          state: {
                            attachedContext: { type: 'paper', label: p.title.slice(0, 60), data: p },
                          },
                        })
                      }
                      className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-teal-600 dark:text-slate-400"
                    >
                      <Bot className="h-3.5 w-3.5" /> Discuss with AI
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}

          <div className="flex justify-between pt-2">
            <button
              disabled={page <= 1}
              onClick={() => search(page - 1)}
              className="rounded-lg border px-4 py-1.5 text-sm disabled:opacity-40 dark:border-slate-700"
            >
              Previous
            </button>
            <button
              disabled={page * 10 >= total}
              onClick={() => search(page + 1)}
              className="rounded-lg border px-4 py-1.5 text-sm disabled:opacity-40 dark:border-slate-700"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
