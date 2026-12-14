import { AlertTriangle } from 'lucide-react';

export default function MedicalDisclaimer({ compact = false, customText }) {
  return (
    <div
      className={`rounded-lg border border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700/60 dark:bg-amber-950/40 dark:text-amber-200 ${
        compact ? 'px-3 py-2 text-xs' : 'p-4 text-sm'
      } flex items-start gap-2.5`}
    >
      <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
      <p>
        <strong>Medical Disclaimer:</strong>{' '}
        {customText ||
          'This tool is strictly for medical research and educational purposes. It is NOT a diagnostic or prescribing tool. Always consult a qualified healthcare professional before making clinical or medication decisions.'}
      </p>
    </div>
  );
}
