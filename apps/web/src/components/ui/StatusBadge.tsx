import { clsx } from 'clsx';

const STATUS_STYLES: Record<string, string> = {
  UPLOADED: 'bg-slate-100 text-slate-700 border-slate-200',
  QUEUED: 'bg-blue-50 text-blue-700 border-blue-200',
  PROCESSING: 'bg-blue-50 text-[#2563EB] border-blue-200',
  OCR_COMPLETED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  EXTRACTION_COMPLETED: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  VALIDATION_PENDING: 'bg-amber-50 text-amber-700 border-amber-200',
  REVIEW_REQUIRED: 'bg-amber-50 text-amber-800 border-amber-200',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  APPROVED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  SUCCEEDED: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200',
  FAILED: 'bg-rose-50 text-rose-700 border-rose-200',
  PENDING: 'bg-slate-100 text-slate-700 border-slate-200',
};

const STATUS_LABELS: Record<string, string> = {
  UPLOADED: 'Uploaded',
  QUEUED: 'In Queue',
  PROCESSING: 'Reading Invoice',
  OCR_COMPLETED: 'Text Read',
  EXTRACTION_COMPLETED: 'Fields Extracted',
  VALIDATION_PENDING: 'Checking Totals',
  REVIEW_REQUIRED: 'Needs Review',
  COMPLETED: 'Completed',
  APPROVED: 'Approved',
  SUCCEEDED: 'Completed',
  REJECTED: 'Rejected',
  FAILED: 'Failed',
  PENDING: 'Waiting',
};

export function StatusBadge({ status }: { status: string }) {
  const style = STATUS_STYLES[status] ?? 'bg-slate-100 text-slate-700 border-slate-200';
  const label = STATUS_LABELS[status] ?? status.replace(/_/g, ' ');
  return (
    <span
      className={clsx(
        'inline-flex items-center rounded-none border px-2.5 py-0.5 text-xs font-medium',
        style,
      )}
    >
      {label}
    </span>
  );
}
