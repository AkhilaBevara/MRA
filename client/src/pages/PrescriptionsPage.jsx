import { useState } from 'react';
import toast from 'react-hot-toast';
import { Download, FileUp, ShieldAlert, ShieldCheck, Sparkles } from 'lucide-react';
import api from '../api/client';
import MedicalDisclaimer from '../components/MedicalDisclaimer';
import LoadingSkeleton from '../components/LoadingSkeleton';

export default function PrescriptionsPage() {
  const [file, setFile] = useState(null);
  const [rawText, setRawText] = useState('');
  const [inputType, setInputType] = useState('text');
  const [extracted, setExtracted] = useState([]);
  const [analysis, setAnalysis] = useState(null);
  const [saveAnalysis, setSaveAnalysis] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleExtract = async () => {
    if (!file && !rawText.trim()) {
      return toast.error('Upload a prescription image/PDF or paste text');
    }
    setLoading(true);
    setAnalysis(null);
    try {
      const formData = new FormData();
      if (file) formData.append('file', file);
      else formData.append('text', rawText);

      const res = await api.post('/prescriptions/extract', formData);
      setExtracted(res.data.medicines || []);
      setInputType(res.data.inputType);
      toast.success('Medicines extracted. Please review and confirm.');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Extraction failed');
    } finally {
      setLoading(false);
    }
  };

  const updateMed = (idx, field, value) => {
    setExtracted((prev) => prev.map((m, i) => (i === idx ? { ...m, [field]: value } : m)));
  };

  const handleAnalyze = async () => {
    if (!extracted.length) return;
    setLoading(true);
    try {
      const res = await api.post('/prescriptions/analyze', {
        medicines: extracted,
        inputType,
        save: saveAnalysis,
      });
      setAnalysis(res.data.analysis);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Analysis failed');
    } finally {
      setLoading(false);
    }
  };

  const downloadPDF = () => {
    if (!analysis?._id) return;
    const base = import.meta.env.VITE_API_BASE_URL || '/api';
    window.open(`${base}/prescriptions/${analysis._id}/pdf`, '_blank');
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Prescription Analyzer</h1>
        <p className="text-sm text-slate-500">
          Explains when, why, and how to take each medication. Do not upload identifying patient details.
        </p>
      </div>

      <MedicalDisclaimer customText="Educational explanation only. Always follow your prescriber's exact instructions and never change your dose without consulting a qualified professional." />

      <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="block text-sm font-medium mb-1">Upload Image (JPG/PNG/WebP) or PDF (max 5 MB)</label>
            <input
              type="file"
              accept=".jpg,.jpeg,.png,.webp,.pdf"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-teal-50 file:px-4 file:py-2 file:text-teal-700"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Or Paste Prescription Text</label>
            <textarea
              rows={3}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder="e.g. Metformin 500mg PO BID with meals x 30 days"
              className="w-full rounded-lg border border-slate-300 bg-white p-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        </div>

        <button
          onClick={handleExtract}
          disabled={loading}
          className="flex items-center gap-2 rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
        >
          <FileUp className="h-4 w-4" /> Extract Medications
        </button>
      </div>

      {loading && <LoadingSkeleton rows={3} />}

      {!loading && extracted.length > 0 && !analysis && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900 space-y-4">
          <h2 className="font-bold">Confirm Extracted Medications</h2>
          {extracted.map((m, idx) => (
            <div key={idx} className="grid gap-2 sm:grid-cols-4 border-b pb-3 dark:border-slate-800">
              <input
                value={m.drugName}
                onChange={(e) => updateMed(idx, 'drugName', e.target.value)}
                placeholder="Drug Name"
                className="rounded border px-2.5 py-1.5 text-sm dark:bg-slate-800 dark:border-slate-700"
              />
              <input
                value={m.strength}
                onChange={(e) => updateMed(idx, 'strength', e.target.value)}
                placeholder="Strength"
                className="rounded border px-2.5 py-1.5 text-sm dark:bg-slate-800 dark:border-slate-700"
              />
              <input
                value={m.frequency}
                onChange={(e) => updateMed(idx, 'frequency', e.target.value)}
                placeholder="Frequency"
                className="rounded border px-2.5 py-1.5 text-sm dark:bg-slate-800 dark:border-slate-700"
              />
              <input
                value={m.instructions}
                onChange={(e) => updateMed(idx, 'instructions', e.target.value)}
                placeholder="Instructions"
                className="rounded border px-2.5 py-1.5 text-sm dark:bg-slate-800 dark:border-slate-700"
              />
              {m.uncertainFields?.length > 0 && (
                <p className="sm:col-span-4 text-xs text-amber-600">
                  Uncertain fields flagged: {m.uncertainFields.join(', ')}
                </p>
              )}
            </div>
          ))}

          <div className="flex flex-wrap items-center justify-between gap-4">
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={saveAnalysis}
                onChange={(e) => setSaveAnalysis(e.target.checked)}
              />
              Save this analysis to my account
            </label>
            <button
              onClick={handleAnalyze}
              className="flex items-center gap-2 rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
            >
              <Sparkles className="h-4 w-4" /> Generate Educational Breakdown
            </button>
          </div>
        </div>
      )}

      {!loading && analysis && (
        <div className="space-y-6">
          <div className="flex justify-end">
            <button
              onClick={downloadPDF}
              className="flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white dark:bg-teal-600"
            >
              <Download className="h-4 w-4" /> Download PDF Report
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {analysis.explanations?.map((exp, i) => (
              <div
                key={i}
                className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-2 text-sm"
              >
                <h3 className="text-lg font-bold text-teal-600 dark:text-teal-400">{exp.drugName}</h3>
                <p><strong>Why prescribed:</strong> {exp.whyPrescribed}</p>
                <p><strong>When to take:</strong> {exp.whenToTake}</p>
                <p><strong>How to take:</strong> {exp.howToTake}</p>
                {exp.commonSideEffects?.length > 0 && (
                  <p><strong>Common side effects:</strong> {exp.commonSideEffects.join(', ')}</p>
                )}
                {exp.seriousWarnings?.length > 0 && (
                  <p className="text-rose-700 dark:text-rose-300">
                    <strong>Warning signs:</strong> {exp.seriousWarnings.join(', ')}
                  </p>
                )}
                {exp.foodAlcoholCautions && <p><strong>Food/Alcohol:</strong> {exp.foodAlcoholCautions}</p>}
                {exp.missedDoseGuidance && <p><strong>Missed dose:</strong> {exp.missedDoseGuidance}</p>}
                {exp.storage && <p><strong>Storage:</strong> {exp.storage}</p>}
              </div>
            ))}
          </div>

          {analysis.interactions?.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900 space-y-3">
              <h3 className="font-bold">Medication Interaction Check (Groq AI)</h3>
              <div className="grid gap-3 md:grid-cols-2">
                {analysis.interactions.map((item, idx) => {
                  const isSafe = item.verdict === 'Safe' || ['None', 'Minor'].includes(item.severity);
                  return (
                    <div
                      key={idx}
                      className={`rounded-lg border p-3.5 text-sm space-y-1.5 ${
                        isSafe
                          ? 'border-emerald-200 bg-emerald-50/50 dark:border-emerald-900 dark:bg-emerald-950/20'
                          : 'border-rose-200 bg-rose-50/50 dark:border-rose-900 dark:bg-rose-950/20'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold">
                          {item.drugA} + {item.drugB}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase text-white ${
                            isSafe ? 'bg-emerald-600' : 'bg-rose-600'
                          }`}
                        >
                          {isSafe ? <ShieldCheck className="h-3 w-3" /> : <ShieldAlert className="h-3 w-3" />}
                          {isSafe ? 'Safe' : 'Risky'}
                        </span>
                      </div>
                      <p className="text-xs leading-relaxed">{item.explanation}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {analysis.dailySchedule?.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="font-bold mb-3">Daily Dosage Schedule</h3>
              <table className="w-full text-sm text-left">
                <thead>
                  <tr className="border-b dark:border-slate-800">
                    <th className="py-2">Time</th>
                    <th className="py-2">Medicines</th>
                    <th className="py-2">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {analysis.dailySchedule.map((s, i) => (
                    <tr key={i} className="border-b last:border-0 dark:border-slate-800">
                      <td className="py-2 font-medium">{s.timeOfDay}</td>
                      <td className="py-2">{s.medicines?.join(', ')}</td>
                      <td className="py-2 text-slate-500">{s.notes}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {analysis.questionsForDoctor?.length > 0 && (
            <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="font-bold mb-2">Questions to Ask Your Doctor / Pharmacist</h3>
              <ul className="list-disc pl-5 text-sm space-y-1">
                {analysis.questionsForDoctor.map((q, i) => (
                  <li key={i}>{q}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
