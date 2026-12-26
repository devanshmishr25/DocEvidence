import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Play,
  ScanText,
  Search,
  ShieldCheck,
  Square,
  UploadCloud,
  Webhook,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';

type JourneyTabKey = 'intake' | 'extract' | 'validate' | 'review' | 'export';
type PlatformTab = 'documents' | 'jobs' | 'review' | 'analytics';
type TeamViewKey = 'controller' | 'reviewer' | 'finance';

interface JourneyRow {
  label: string;
  detail: string;
}

interface JourneyStage {
  key: JourneyTabKey;
  tabLabel: string;
  intro: string;
  canvasGradient: string;
  rows: readonly [JourneyRow, JourneyRow, JourneyRow, JourneyRow];
}

const JOURNEY_STAGES: readonly JourneyStage[] = [
  {
    key: 'intake',
    tabLabel: 'Upload',
    intro: 'Drop vendor PDFs or scanned invoice photos into your company workspace.',
    canvasGradient: 'from-[#60A5FA] via-[#93C5FD] to-[#E0F2FE]',
    rows: [
      {
        label: '1. Select your company workspace',
        detail: 'Pick which organization or branch you are uploading bills for.',
      },
      {
        label: '2. Drop PDF, PNG, or JPG bills',
        detail: 'Upload single invoices or a batch folder together.',
      },
      {
        label: '3. Automatic duplicate protection',
        detail: 'Instantly flags if the exact same bill was already uploaded.',
      },
      {
        label: '4. Stored privately & queued',
        detail: 'Original files stay locked inside your workspace while reading starts.',
      },
    ],
  },
  {
    key: 'extract',
    tabLabel: 'Extract',
    intro: 'DocEvidence reads your invoice and fills out every billing detail automatically.',
    canvasGradient: 'from-[#3B82F6] via-[#60A5FA] to-[#DBEAFE]',
    rows: [
      {
        label: '1. Works on PDFs & phone photos',
        detail: 'Reads digital PDFs cleanly and runs OCR on scanned bills.',
      },
      {
        label: '2. Captures vendor & tax details',
        detail: 'Pulls supplier name, GSTIN, invoice number, dates, and currency.',
      },
      {
        label: '3. Reads every line item row',
        detail: 'Captures item descriptions, quantities, unit rates, and amounts.',
      },
      {
        label: '4. Leaves unreadable values blank',
        detail: 'Never invents missing numbers so your team always spots real gaps.',
      },
    ],
  },
  {
    key: 'validate',
    tabLabel: 'Verify Totals',
    intro: 'Every subtotal, tax rate, and invoice date is checked before anyone approves.',
    canvasGradient: 'from-[#0EA5E9] via-[#38BDF8] to-[#BAE6FD]',
    rows: [
      {
        label: '1. Checks line-item math',
        detail: 'Verifies quantity times unit price matches every row total.',
      },
      {
        label: '2. Verifies tax & final total',
        detail: 'Confirms subtotal plus GST equals the final bill amount.',
      },
      {
        label: '3. Checks dates & GSTIN format',
        detail: 'Confirms invoice dates, due dates, and 15-character GSTIN patterns.',
      },
      {
        label: '4. Flags issues clearly',
        detail: 'Any mismatch sends the bill straight to Review with clear alerts.',
      },
    ],
  },
  {
    key: 'review',
    tabLabel: 'Review',
    intro: 'Compare extracted fields side-by-side with the original bill before signing off.',
    canvasGradient: 'from-[#2563EB] via-[#60A5FA] to-[#DBEAFE]',
    rows: [
      {
        label: '1. Original invoice next to fields',
        detail: 'Inspect the uploaded PDF alongside every extracted number.',
      },
      {
        label: '2. Edit any field inline',
        detail: 'Update missing due dates or totals right on screen.',
      },
      {
        label: '3. Full edit history & comments',
        detail: 'Every correction saves a new version with reviewer notes.',
      },
      {
        label: '4. Explicit Approve or Reject',
        detail: 'Nothing marks itself approved until an authorized reviewer clicks Approve.',
      },
    ],
  },
  {
    key: 'export',
    tabLabel: 'Export',
    intro: 'Download verified invoice records or send them directly into your accounting tools.',
    canvasGradient: 'from-[#0284C7] via-[#38BDF8] to-[#E0F2FE]',
    rows: [
      {
        label: '1. Download spreadsheet CSV',
        detail: 'Export clean line-item spreadsheets for Excel, Tally, or Zoho Books.',
      },
      {
        label: '2. Download structured JSON',
        detail: 'Pull complete vendor, tax, and line-item records in one file.',
      },
      {
        label: '3. Automatic approval sync',
        detail: 'Send instant notifications to your ERP when a bill is approved.',
      },
      {
        label: '4. Search approved bills anytime',
        detail: 'Look up past vendor invoices across your workspace in seconds.',
      },
    ],
  },
];

const CORE_PILLARS = [
  {
    title: 'Intelligent Document Processing',
    note: 'Upload PDF, PNG & JPG bills with instant duplicate checks',
    icon: UploadCloud,
  },
  {
    title: 'AI-Powered Data Extraction',
    note: 'Turn unstructured bills into clean vendor, GST & line-item data',
    icon: ScanText,
  },
  {
    title: 'Automated Validation',
    note: 'Verify line math, tax calculations, and dates automatically',
    icon: ShieldCheck,
  },
  {
    title: 'Human-in-the-Loop Review',
    note: 'Inspect side-by-side and approve before anything exports',
    icon: FileCheck2,
  },
];

const TEAM_ROLE_KEYS: readonly TeamViewKey[] = ['controller', 'reviewer', 'finance'];

const TEAM_ROLES: Record<
  TeamViewKey,
  {
    tabLabel: string;
    roleTitle: string;
    headline: string;
    points: readonly [string, string];
    metricA: { label: string; value: string };
    metricB: { label: string; value: string };
  }
> = {
  controller: {
    tabLabel: 'Finance Controller',
    roleTitle: 'Finance & Accounts Leads',
    headline: 'Every GSTIN, subtotal, and tax total is verified automatically before entering your books.',
    points: [
      'Spots line-item calculation errors and duplicate bills early',
      'Keeps every approval backed by human sign-off and full history',
    ],
    metricA: { label: 'Approval Gate', value: 'Human Sign-Off' },
    metricB: { label: 'Duplicate Guard', value: 'File & Invoice #' },
  },
  reviewer: {
    tabLabel: 'AP Reviewer',
    roleTitle: 'Accounts Payable Teams',
    headline: 'Compare the original vendor PDF side-by-side with extracted fields instead of typing everything manually.',
    points: [
      'See flagged rules highlighted immediately in your Review Queue',
      'Edit missing dates or totals with clear version tracking',
    ],
    metricA: { label: 'Supported Uploads', value: 'PDF · PNG · JPG' },
    metricB: { label: 'Ready Exports', value: 'CSV & JSON' },
  },
  finance: {
    tabLabel: 'Operations Lead',
    roleTitle: 'Multi-Branch Operations',
    headline: 'Keep every company branch in its own isolated workspace with clear team permissions.',
    points: [
      'Separate Owner, Admin, Member, and Reviewer access per organization',
      'Search approved vendor bills across your organization anytime',
    ],
    metricA: { label: 'Workspace Scope', value: 'Strictly Isolated' },
    metricB: { label: 'Audit History', value: 'Every Action Logged' },
  },
};

const PLATFORM_TABS: ReadonlyArray<{
  key: PlatformTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { key: 'documents', label: 'Documents', icon: FileText },
  { key: 'jobs', label: 'Processing Jobs', icon: Clock },
  { key: 'review', label: 'Review Queue', icon: CheckCircle2 },
  { key: 'analytics', label: 'Analytics & Search', icon: BarChart3 },
];

const STATIC_FAQS = [
  {
    q: 'Are invoices ever approved automatically without checking?',
    a: 'No. Every bill is checked for math and required details first, and stays pending until an authorized team member clicks Approve.',
  },
  {
    q: 'What happens if a scanned bill is missing a date or number?',
    a: 'DocEvidence never invents missing values. Unreadable fields stay blank and the bill goes straight to the Review Queue for your team.',
  },
  {
    q: 'How do you catch calculation errors on vendor invoices?',
    a: 'Every row quantity times rate, subtotal, GST tax amount, total payable, and duplicate invoice check runs automatically after extraction.',
  },
  {
    q: 'Who can see our uploaded PDFs and financial data?',
    a: 'Only members invited into your company workspace. Documents are stored privately and never shared across organizations.',
  },
];

function JourneyVisualCanvas({ stageKey }: { stageKey: JourneyTabKey }) {
  if (stageKey === 'intake') {
    return (
      <div className="w-full max-w-lg space-y-5">
        <div className="border border-white/80 bg-white p-4 shadow-xl sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3">
            <span className="text-sm font-semibold text-[#0B0F19]">Upload Vendor Bills</span>
            <span className="bg-[#F1F5F9] px-2.5 py-1 text-xs font-semibold text-[#0B0F19]">
              Workspace: Finance Ops
            </span>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="border border-[#E5E7EB] bg-[#F8FAFC] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <FileText className="h-4 w-4 text-[#2563EB]" />
                <span className="bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">Uploaded</span>
              </div>
              <p className="mt-2 truncate text-xs font-semibold text-[#0B0F19]">northstar_dec_bill.pdf</p>
              <p className="mt-0.5 text-[11px] text-[#64748B]">412 KB &bull; PDF verified</p>
            </div>
            <div className="border border-[#E5E7EB] bg-[#F8FAFC] p-3.5">
              <div className="flex items-center justify-between gap-2">
                <FileText className="h-4 w-4 text-[#0EA5E9]" />
                <span className="bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">Unique</span>
              </div>
              <p className="mt-2 truncate text-xs font-semibold text-[#0B0F19]">freight_invoice_09.jpg</p>
              <p className="mt-0.5 text-[11px] text-[#64748B]">No duplicate found</p>
            </div>
          </div>
        </div>

        <div className="mx-auto flex h-8 w-36 items-center justify-between border-x-2 border-t-2 border-white/85 sm:h-9 sm:w-56">
          <span className="mx-auto h-full w-[2px] bg-white/85" />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border border-white/80 bg-white px-4 py-3.5 shadow-xl sm:px-5 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <img
              src="/images/indian-controller.jpg"
              alt="Finance workspace owner"
              className="h-10 w-10 shrink-0 border border-[#CBD5E1] object-cover"
            />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-[#0B0F19]">Safely Stored &amp; Queued</p>
              <p className="text-xs text-[#64748B]">Next: Reading invoice fields automatically</p>
            </div>
          </div>
          <span className="shrink-0 border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0B0F19]">
            In Progress
          </span>
        </div>
      </div>
    );
  }

  if (stageKey === 'extract') {
    return (
      <div className="w-full max-w-lg border border-white/80 bg-white p-4 shadow-xl sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3.5">
          <span className="text-sm font-semibold text-[#0B0F19]">Invoice Details Extracted</span>
          <span className="bg-[#F1F5F9] px-2.5 py-1 text-xs font-semibold text-[#0B0F19]">
            From Page 1
          </span>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-12">
          <div className="border border-[#E5E7EB] bg-[#F8FAFC] p-3.5 sm:col-span-5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">Original Bill</p>
            <div className="mt-3 space-y-2 font-mono text-[11px] text-[#334155]">
              <p className="font-semibold text-[#0B0F19]">NORTHSTAR CLOUD</p>
              <p>GSTIN: 27AAACN1234F1Z5</p>
              <p>Bill # INV-2026-0418</p>
              <p className="border-l-2 border-[#0B0F19] bg-white px-2 py-1 font-semibold text-[#0B0F19]">
                Total: INR 11,800.00
              </p>
            </div>
          </div>

          <div className="space-y-2 text-xs sm:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F8FAFC] px-3 py-2.5">
              <span className="text-[#64748B]">Vendor Name</span>
              <span className="font-semibold text-[#0B0F19]">Northstar Cloud Pvt Ltd</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F8FAFC] px-3 py-2.5">
              <span className="text-[#64748B]">Vendor GSTIN</span>
              <span className="font-mono font-semibold text-[#0B0F19]">27AAACN1234F1Z5</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F8FAFC] px-3 py-2.5">
              <span className="text-[#64748B]">Invoice Number</span>
              <span className="font-mono font-semibold text-[#0B0F19]">INV-2026-0418</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 border border-[#0B0F19]/15 bg-[#F8FAFC] px-3 py-2.5">
              <span className="font-semibold text-[#0B0F19]">Total Payable</span>
              <span className="font-mono font-bold text-[#0B0F19]">INR 11,800.00</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (stageKey === 'validate') {
    return (
      <div className="w-full max-w-lg border border-white/80 bg-white p-4 shadow-xl sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3.5">
          <span className="text-sm font-semibold text-[#0B0F19]">Math &amp; Rule Checks</span>
          <span className="bg-[#F1F5F9] px-2.5 py-1 text-xs font-semibold text-[#0B0F19]">
            Automatic
          </span>
        </div>
        <div className="mt-4 space-y-3 text-xs sm:text-sm">
          <div className="flex items-center justify-between gap-3 bg-emerald-50 px-3.5 py-2.5 text-emerald-900 sm:px-4 sm:py-3">
            <span>Line items match subtotal (8,000 + 2,000 = 10,000)</span>
            <Check className="h-4 w-4 shrink-0" />
          </div>
          <div className="flex items-center justify-between gap-3 bg-emerald-50 px-3.5 py-2.5 text-emerald-900 sm:px-4 sm:py-3">
            <span>Subtotal + 18% GST = Total (11,800.00)</span>
            <Check className="h-4 w-4 shrink-0" />
          </div>
          <div className="flex items-center justify-between gap-3 bg-emerald-50 px-3.5 py-2.5 text-emerald-900 sm:px-4 sm:py-3">
            <span>No duplicate bill number in workspace</span>
            <Check className="h-4 w-4 shrink-0" />
          </div>
          <div className="flex items-center justify-between gap-3 border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-amber-900 sm:px-4 sm:py-3">
            <span>Due date missing on scan</span>
            <span className="shrink-0 font-semibold">Needs Review</span>
          </div>
        </div>
      </div>
    );
  }

  if (stageKey === 'review') {
    return (
      <div className="w-full max-w-lg border border-white/80 bg-white p-4 shadow-xl sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3.5">
          <div className="flex items-center gap-2.5">
            <img
              src="/images/indian-controller.jpg"
              alt="Finance reviewer"
              className="h-8 w-8 shrink-0 border border-[#CBD5E1] object-cover"
            />
            <span className="text-sm font-semibold text-[#0B0F19]">Side-by-Side Review</span>
          </div>
          <span className="bg-[#F1F5F9] px-2.5 py-1 text-xs font-semibold text-[#0B0F19]">
            Version 2
          </span>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 text-xs sm:grid-cols-2 sm:text-sm">
          <div className="border border-[#E5E7EB] bg-[#F8FAFC] p-4">
            <p className="text-[11px] font-semibold uppercase text-[#64748B]">Original Bill</p>
            <p className="mt-2 font-mono text-xs font-semibold text-[#0B0F19]">INV-2026-0418</p>
            <p className="mt-1.5 text-xs text-[#475569]">Payment Terms: Net 14</p>
            <p className="mt-2 border border-[#CBD5E1] bg-white px-2 py-1 font-mono text-xs font-semibold text-[#0B0F19]">
              Due: 2026-12-26
            </p>
          </div>
          <div className="flex flex-col justify-between gap-3">
            <div className="border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-2.5">
              <span className="text-[11px] text-[#64748B]">Updated Due Date</span>
              <p className="mt-0.5 font-mono text-xs font-semibold text-[#0B0F19]">2026-12-26</p>
            </div>
            <div className="border border-[#E5E7EB] bg-[#F8FAFC] px-3 py-2.5">
              <span className="text-[11px] text-[#64748B]">Reviewer Note</span>
              <p className="mt-0.5 text-xs text-[#0B0F19]">Confirmed Net 14 on bill</p>
            </div>
            <div className="flex gap-2">
              <span className="flex-1 bg-[#2563EB] py-2 text-center text-xs font-semibold text-white">
                Approve
              </span>
              <span className="border border-[#E5E7EB] px-3 py-2 text-xs font-medium text-[#475569]">
                Reject
              </span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-lg border border-white/80 bg-white p-4 shadow-xl sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3.5">
        <span className="text-sm font-semibold text-[#0B0F19]">Approved &amp; Ready to Export</span>
        <span className="bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
          Verified
        </span>
      </div>
      <div className="mt-4 space-y-3 text-xs sm:text-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F8FAFC] px-4 py-3">
          <span className="flex items-center gap-2.5 font-semibold text-[#0B0F19]">
            <FileSpreadsheet className="h-4 w-4 shrink-0 text-[#0EA5E9]" />
            Accounting Spreadsheet (CSV)
          </span>
          <span className="font-mono text-xs text-[#64748B]">Ready</span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#F8FAFC] px-4 py-3">
          <span className="flex items-center gap-2.5 font-semibold text-[#0B0F19]">
            <FileText className="h-4 w-4 shrink-0 text-[#2563EB]" />
            Structured Invoice File (JSON)
          </span>
          <span className="font-mono text-xs text-[#64748B]">INV-2026-0418.json</span>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border border-[#E5E7EB] bg-[#F8FAFC] px-4 py-3">
          <span className="flex items-center gap-2.5 font-semibold text-[#0B0F19]">
            <Webhook className="h-4 w-4 shrink-0 text-emerald-600" />
            ERP Sync Notification
          </span>
          <span className="font-semibold text-emerald-800">Delivered</span>
        </div>
      </div>
    </div>
  );
}

export function HomePage() {
  const [journeyIdx, setJourneyIdx] = useState<number>(0);
  const [cycleSeed, setCycleSeed] = useState<number>(0);
  const [isJourneyPaused, setIsJourneyPaused] = useState<boolean>(false);
  const [activeRowIdx, setActiveRowIdx] = useState<number>(0);
  const [platformTab, setPlatformTab] = useState<PlatformTab>('documents');
  const [teamTab, setTeamTab] = useState<TeamViewKey>('controller');

  useEffect(() => {
    if (isJourneyPaused) return;
    const timer = window.setTimeout(() => {
      setJourneyIdx((cur) => (cur + 1) % JOURNEY_STAGES.length);
      setActiveRowIdx(0);
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [journeyIdx, cycleSeed, isJourneyPaused]);

  const currentStage = JOURNEY_STAGES[journeyIdx] ?? JOURNEY_STAGES[0]!;
  const platformIdx = Math.max(
    0,
    PLATFORM_TABS.findIndex((t) => t.key === platformTab),
  );
  const teamIdx = Math.max(0, TEAM_ROLE_KEYS.indexOf(teamTab));

  const goToStage = (idx: number) => {
    setJourneyIdx((idx + JOURNEY_STAGES.length) % JOURNEY_STAGES.length);
    setActiveRowIdx(0);
    setCycleSeed((s) => s + 1);
  };

  const toggleJourneyPause = () => {
    setIsJourneyPaused((paused) => {
      if (paused) {
        setCycleSeed((s) => s + 1);
      }
      return !paused;
    });
  };

  return (
    <div className="w-full bg-white text-[#0B0F19]">
      {/* 1. COMPACT FIRST-SCREEN HERO (CLEARS IN ONE SCROLL) */}
      <section className="relative flex w-full flex-col items-center justify-center overflow-hidden border-b border-[#E5E7EB] bg-white py-12 lg:h-[calc(100vh-80px)] lg:min-h-[500px] lg:max-h-[640px] lg:py-0">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-4 right-4 z-10 border-x border-[#E5E7EB] sm:left-7 sm:right-7"
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            className="absolute -left-[12px] top-1/3 h-6 w-6 text-[#38BDF8]"
          >
            <path
              d="M12 1L14.8 9.2L23 12L14.8 14.8L12 23L9.2 14.8L1 12L9.2 9.2L12 1Z"
              fill="currentColor"
            />
          </svg>
        </div>

        <div aria-hidden="true" className="pointer-events-none absolute inset-0 flex justify-between">
          <div className="flex h-full items-end">
            <span className="h-[92%] w-2.5 bg-gradient-to-t from-[#2563EB] via-[#38BDF8]/80 to-[#E0F2FE]/35 sm:w-14 lg:w-20" />
            <span className="hidden h-[78%] w-12 bg-gradient-to-t from-[#0EA5E9] via-[#60A5FA]/75 to-transparent sm:block lg:w-20" />
            <span className="hidden h-[62%] w-12 bg-gradient-to-t from-[#A3E635]/80 via-[#6EE7B7]/65 to-transparent md:block lg:w-20" />
            <span className="hidden h-[46%] w-12 bg-gradient-to-t from-[#86EFAC]/65 via-[#BAE6FD]/45 to-transparent lg:block lg:w-16" />
            <span className="hidden h-[28%] w-16 bg-gradient-to-t from-[#E0F2FE]/70 to-transparent xl:block" />
          </div>
          <div className="flex h-full items-end">
            <span className="hidden h-[28%] w-16 bg-gradient-to-t from-[#E0F2FE]/70 to-transparent xl:block" />
            <span className="hidden h-[46%] w-12 bg-gradient-to-t from-[#86EFAC]/65 via-[#BAE6FD]/45 to-transparent lg:block lg:w-16" />
            <span className="hidden h-[62%] w-12 bg-gradient-to-t from-[#A3E635]/80 via-[#6EE7B7]/65 to-transparent md:block lg:w-20" />
            <span className="hidden h-[78%] w-12 bg-gradient-to-t from-[#0EA5E9] via-[#60A5FA]/75 to-transparent sm:block lg:w-20" />
            <span className="h-[92%] w-2.5 bg-gradient-to-t from-[#2563EB] via-[#38BDF8]/80 to-[#E0F2FE]/35 sm:w-14 lg:w-20" />
          </div>
        </div>

        <div className="relative z-10 mx-auto w-full max-w-[1440px] px-7 sm:px-10 lg:px-16">
          <div className="mx-auto max-w-5xl text-center">
            <img
              src="/images/brand-icon.png"
              alt="DocEvidence"
              className="mx-auto h-9 w-auto select-none object-contain sm:h-10"
            />

            <h1 className="mt-4 text-3xl font-medium tracking-[-0.03em] text-[#0B0F19] sm:mt-5 sm:text-5xl lg:text-[4rem] lg:leading-[1.06]">
              Transform Your Documents
              <span className="block">Into Actionable Intelligence</span>
            </h1>

            <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-[#475569] sm:mt-4 sm:text-lg sm:leading-relaxed">
              Upload vendor bills, extract every line item automatically, verify tax math, and sign off side-by-side before exporting to your books.
            </p>
          </div>

          <div className="relative mx-auto mt-6 max-w-4xl sm:mt-8">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-8 right-8 top-1/2 hidden h-px -translate-y-1/2 bg-[#E5E7EB] sm:block"
            />
            <div className="relative grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center sm:justify-between sm:gap-3.5">
              {[
                { label: 'PDF & Image', icon: FileText, color: 'text-[#2563EB]' },
                { label: 'OCR + Extraction', icon: ScanText, color: 'text-[#0EA5E9]' },
                { label: 'Math & Tax Checks', icon: ShieldCheck, color: 'text-emerald-600' },
                { label: 'Human Review', icon: FileCheck2, color: 'text-[#4F46E5]' },
              ].map((chip) => {
                const Icon = chip.icon;
                return (
                  <span
                    key={chip.label}
                    className="inline-flex items-center justify-center gap-2 rounded-full border border-[#E5E7EB] bg-white px-3 py-2 text-xs font-medium text-[#0B0F19] shadow-xs sm:px-5 sm:py-2.5 sm:text-sm"
                  >
                    <Icon className={`h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4 ${chip.color}`} />
                    <span className="truncate">{chip.label}</span>
                  </span>
                );
              })}
            </div>
          </div>

          <div className="mt-7 flex flex-col items-stretch justify-center gap-3 sm:mt-8 sm:flex-row sm:items-center sm:gap-4">
            <Link to="/register" className="w-full sm:w-auto">
              <Button size="lg" className="w-full rounded-none px-6 py-3.5 text-sm font-medium sm:w-auto sm:px-10 sm:text-base">
                Get Started
                <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
            <Link to="/product" className="w-full sm:w-auto">
              <Button size="lg" variant="dark" className="w-full rounded-none px-6 py-3.5 text-sm font-medium sm:w-auto sm:px-10 sm:text-base">
                Explore Platform
              </Button>
            </Link>
          </div>
        </div>
      </section>

      {/* 2. FULL-WIDTH HAIRLINE 4-CELL CORE CAPABILITIES GRID */}
      <section className="w-full border-b border-[#E5E7EB] bg-white">
        <div className="mx-4 border-x border-[#E5E7EB] sm:mx-7">
          <div className="border-b border-[#E5E7EB] py-4 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#475569]">
              Built for Verifiable Invoice Operations
            </p>
          </div>
          <div className="grid grid-cols-1 divide-y divide-[#E5E7EB] sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
            {CORE_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div key={pillar.title} className="p-8 lg:px-9 lg:py-12">
                  <Icon className="h-6 w-6 text-[#2563EB]" />
                  <h2 className="mt-4 text-base font-semibold text-[#0B0F19]">{pillar.title}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-[#475569]">{pillar.note}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 3. SMOOTH HORIZONTAL SLIDING 5-STEP WORKFLOW CAROUSEL */}
      <section className="w-full border-b border-[#E5E7EB] bg-white">
        <div className="mx-4 border-x border-[#E5E7EB] px-4 py-14 sm:mx-7 sm:px-10 lg:px-14 lg:py-28">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-3xl">
              <h2 className="text-2xl font-medium tracking-[-0.025em] text-[#0B0F19] sm:text-4xl lg:text-[2.75rem] lg:leading-[1.12]">
                Every stage of invoice processing.{' '}
                <span className="block">Clear from upload to export.</span>
              </h2>
              <p className="mt-4 text-base leading-relaxed text-[#475569] sm:text-lg">
                Watch each uploaded bill glide through validation and review in one continuous flow.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label={isJourneyPaused ? 'Start auto-slide' : 'Stop auto-slide'}
                aria-pressed={isJourneyPaused}
                onClick={toggleJourneyPause}
                className={`inline-flex h-9 items-center gap-1.5 border px-3 text-xs font-semibold transition-colors ${
                  isJourneyPaused
                    ? 'border-[#0B0F19] bg-[#0B0F19] text-white hover:bg-[#1E293B]'
                    : 'border-[#E5E7EB] bg-white text-[#0B0F19] hover:bg-[#F8FAFC]'
                }`}
              >
                {isJourneyPaused ? (
                  <>
                    <Play className="h-3 w-3 fill-current" />
                    <span>Start</span>
                  </>
                ) : (
                  <>
                    <Square className="h-3 w-3 fill-current" />
                    <span>Stop</span>
                  </>
                )}
              </button>
              <button
                type="button"
                aria-label="Previous step"
                onClick={() => goToStage(journeyIdx - 1)}
                className="flex h-9 w-9 items-center justify-center border border-[#E5E7EB] bg-white text-[#0B0F19] transition-colors hover:bg-[#F8FAFC]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Next step"
                onClick={() => goToStage(journeyIdx + 1)}
                className="flex h-9 w-9 items-center justify-center border border-[#E5E7EB] bg-white text-[#0B0F19] transition-colors hover:bg-[#F8FAFC]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* 5-Tab Strip */}
          <div
            role="tablist"
            aria-label="Invoice journey stages"
            className="dm-scroll mt-8 flex gap-1.5 overflow-x-auto sm:mt-10 sm:grid sm:grid-cols-5"
          >
            {JOURNEY_STAGES.map((stage, idx) => {
              const active = idx === journeyIdx;
              return (
                <button
                  key={stage.key}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => goToStage(idx)}
                  className={`relative min-w-[104px] shrink-0 overflow-hidden px-3 py-3.5 text-center text-xs font-semibold transition-colors duration-300 sm:min-w-0 sm:px-2 sm:py-4 sm:text-sm ${
                    active
                      ? 'bg-gradient-to-r from-[#DBEAFE] to-[#EFF6FF] text-[#0B0F19]'
                      : 'bg-[#F3F4F6] text-[#475569] hover:bg-[#EFF6FF]/60 hover:text-[#0B0F19]'
                  }`}
                >
                  {stage.tabLabel}
                  {active && (
                    <span
                      key={`${currentStage.key}-${cycleSeed}`}
                      style={{
                        animation: isJourneyPaused ? 'none' : 'dmStepProgress 4.5s linear forwards',
                      }}
                      className="pointer-events-none absolute bottom-0 left-0 h-[3px] bg-[#2563EB]"
                    />
                  )}
                </button>
              );
            })}
          </div>

          {/* Smooth Horizontal Sliding Carousel Viewport (Zero snap, silky 700ms ease glide) */}
          <div className="overflow-hidden border border-[#E5E7EB] bg-white">
            <div
              className="flex transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
              style={{ transform: `translateX(-${journeyIdx * 100}%)` }}
            >
              {JOURNEY_STAGES.map((stage, sIdx) => (
                <div key={stage.key} className="grid w-full shrink-0 lg:grid-cols-12">
                  {/* Left 50% */}
                  <div className="flex flex-col justify-between lg:col-span-6 lg:border-r lg:border-[#E5E7EB]">
                    <div className="p-5 text-sm leading-relaxed text-[#475569] sm:p-8 sm:text-base">
                      {stage.intro}
                    </div>

                    <div className="divide-y divide-[#E5E7EB] border-t border-[#E5E7EB]">
                      {stage.rows.map((row, idx) => {
                        const rowActive = sIdx === journeyIdx ? idx === activeRowIdx : idx === 0;
                        return (
                          <button
                            key={row.label}
                            type="button"
                            onClick={() => setActiveRowIdx(idx)}
                            className={`block w-full px-5 py-4 text-left transition-colors duration-200 sm:px-8 sm:py-5 ${
                              rowActive
                                ? 'border-l-[3px] border-l-[#0B0F19] bg-[#F8FAFC]'
                                : 'border-l-[3px] border-l-transparent bg-white hover:bg-[#F8FAFC]'
                            }`}
                          >
                            <p className="text-sm font-semibold text-[#0B0F19] sm:text-base">{row.label}</p>
                            <p className="mt-1 text-xs leading-relaxed text-[#475569] sm:text-sm">{row.detail}</p>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right 50%: Rich Visual Card */}
                  <div
                    className={`flex min-h-[340px] items-center justify-center bg-gradient-to-br ${stage.canvasGradient} p-4 sm:min-h-[460px] sm:p-8 lg:col-span-6 lg:min-h-[500px] lg:p-12`}
                  >
                    <JourneyVisualCanvas stageKey={stage.key} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. CONTRAST VALIDATION BANNER */}
      <section className="w-full border-b border-white/10 bg-[#040B1B]">
        <div className="mx-4 border-x border-white/15 px-4 py-14 sm:mx-7 sm:px-10 lg:px-14 lg:py-24">
          <div className="grid overflow-hidden border border-white/15 bg-[#061026] lg:grid-cols-12">
            <div className="flex flex-col justify-center p-6 sm:p-10 lg:col-span-5 lg:border-r lg:border-white/15 lg:p-12">
              <span className="text-xs font-semibold uppercase tracking-[0.14em] text-[#A3E635]">
                Accuracy Guardrails
              </span>
              <h2 className="mt-3 text-2xl font-medium tracking-tight text-white sm:text-4xl">
                Every total verified before sign-off
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
                Spot math mismatches, duplicate bill numbers, and missing invoice dates automatically before approved records leave your workspace.
              </p>
            </div>

            <div className="flex min-h-[280px] items-center justify-center bg-gradient-to-br from-[#84CC16]/85 via-[#38BDF8]/80 to-[#2563EB] p-5 sm:min-h-[360px] sm:p-8 lg:col-span-7 lg:p-12">
              <div className="w-full max-w-lg border border-white/50 bg-white/95 p-4 shadow-2xl backdrop-blur-sm sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-[#0B0F19]">
                  <span>Invoice Math Verification</span>
                  <span className="bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                    All Totals Match
                  </span>
                </div>
                <div className="mt-5 grid grid-cols-1 gap-2.5 text-center sm:grid-cols-3 sm:gap-3">
                  <div className="bg-[#F8FAFC] p-3.5">
                    <p className="text-xs text-[#64748B]">Subtotal</p>
                    <p className="mt-1 font-mono text-base font-bold text-[#0B0F19]">10,000</p>
                  </div>
                  <div className="bg-[#F8FAFC] p-3.5">
                    <p className="text-xs text-[#64748B]">IGST 18%</p>
                    <p className="mt-1 font-mono text-base font-bold text-[#0B0F19]">1,800</p>
                  </div>
                  <div className="border border-[#E5E7EB] bg-[#F8FAFC] p-3.5">
                    <p className="text-xs font-semibold text-[#0B0F19]">Final Total</p>
                    <p className="mt-1 font-mono text-base font-bold text-[#0B0F19]">11,800</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. STREAMLINED WORKSPACE PREVIEW (NO DUPLICATE SIDEBAR, SMOOTH SLIDE) */}
      <section className="w-full border-b border-[#E5E7EB] bg-white">
        <div className="mx-4 border-x border-[#E5E7EB] px-4 py-14 sm:mx-7 sm:px-10 lg:px-14 lg:py-28">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-medium tracking-tight text-[#0B0F19] sm:text-4xl">
              The Workspace Behind Every Invoice
            </h2>
            <p className="mt-3 text-sm text-[#475569] sm:text-base">
              One clean dashboard to upload bills, track live progress, review exceptions, and export data.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-center sm:gap-2.5">
            {PLATFORM_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = platformTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setPlatformTab(tab.key)}
                  className={`inline-flex items-center justify-center gap-2 rounded-none border px-3 py-2.5 text-xs font-medium transition-colors duration-200 sm:px-5 sm:text-sm ${
                    active
                      ? 'border-[#2563EB] bg-[#2563EB] text-white'
                      : 'border-[#E5E7EB] bg-white text-[#475569] hover:border-[#0B0F19] hover:text-[#0B0F19]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Clean single-header window with smooth horizontal sliding content */}
          <div className="mt-8 overflow-hidden border border-[#CBD5E1] bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] bg-[#F8FAFC] px-4 py-3 sm:px-6 sm:py-3.5">
              <div className="flex min-w-0 items-center gap-2">
                <span className="h-2.5 w-2.5 shrink-0 bg-slate-300" />
                <span className="h-2.5 w-2.5 shrink-0 bg-slate-300" />
                <span className="h-2.5 w-2.5 shrink-0 bg-[#2563EB]" />
                <span className="ml-1 truncate text-xs font-semibold text-[#0B0F19]">
                  Workspace &bull; Acme Finance Pvt Ltd
                </span>
              </div>
              <span className="shrink-0 text-xs font-medium text-[#64748B]">
                {PLATFORM_TABS[platformIdx]?.label}
              </span>
            </div>

            <div className="overflow-hidden">
              <div
                className="flex transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ transform: `translateX(-${platformIdx * 100}%)` }}
              >
                {/* Slide 1: Documents */}
                <div className="w-full shrink-0 p-4 sm:p-8 lg:p-10">
                  <div className="space-y-4">
                    <h3 className="text-base font-semibold text-[#0B0F19]">Organization Documents</h3>
                    <div className="divide-y divide-[#E5E7EB] border border-[#E5E7EB]">
                      {[
                        ['northstar_cloud_dec.pdf', 'Invoice', 'Completed'],
                        ['metro_freight_881.png', 'Invoice', 'Review Required'],
                        ['datacenter_q4_bill.pdf', 'Invoice', 'Ready to Review'],
                      ].map(([name, type, status]) => (
                        <div
                          key={name}
                          className="flex flex-col gap-2 px-4 py-3.5 text-sm sm:flex-row sm:items-center sm:justify-between sm:px-5 sm:py-4"
                        >
                          <span className="min-w-0 truncate font-medium text-[#0B0F19]">{name}</span>
                          <div className="flex shrink-0 items-center justify-between gap-3 sm:justify-end sm:gap-4">
                            <span className="text-xs text-[#64748B]">{type}</span>
                            <span className="shrink-0 bg-[#F1F5F9] px-2.5 py-1 text-xs font-semibold text-[#0B0F19]">
                              {status}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Slide 2: Processing Jobs */}
                <div className="flex w-full shrink-0 flex-col justify-center p-4 sm:p-8 lg:p-10">
                  <h3 className="text-base font-semibold text-[#0B0F19]">Live Processing Stages</h3>
                  <div className="mt-4 grid gap-4 sm:grid-cols-3">
                    {[
                      { stage: '1. Uploaded & Stored', detail: 'File verified and saved in your private workspace' },
                      { stage: '2. Reading & Extraction', detail: 'Vendor, GSTIN, dates, and line items captured' },
                      { stage: '3. Totals Checked', detail: 'Math verified and updated automatically on screen' },
                    ].map((item) => (
                      <div key={item.stage} className="border border-[#E5E7EB] bg-[#F8FAFC] p-4 sm:p-6">
                        <p className="text-sm font-semibold text-[#0B0F19]">{item.stage}</p>
                        <p className="mt-2 text-xs leading-relaxed text-[#475569]">{item.detail}</p>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Slide 3: Review Queue */}
                <div className="flex w-full shrink-0 flex-col justify-center p-4 sm:p-8 lg:p-10">
                  <h3 className="text-base font-semibold text-[#0B0F19]">Review Queue &amp; Side-by-Side Diff</h3>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div className="border border-[#E5E7EB] bg-[#F8FAFC] p-4 sm:p-6">
                      <p className="text-sm font-semibold text-[#0B0F19]">Original Bill Preview</p>
                      <p className="mt-2 font-mono text-xs text-[#475569]">
                        Vendor: Northstar Cloud &bull; Total: 11,800.00 INR
                      </p>
                    </div>
                    <div className="border border-[#E5E7EB] bg-[#F8FAFC] p-4 sm:p-6">
                      <p className="text-sm font-semibold text-[#0B0F19]">Reviewer Approval</p>
                      <p className="mt-2 text-xs leading-relaxed text-[#475569]">
                        Bills stay pending until an authorized reviewer confirms and approves.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Slide 4: Analytics & Search */}
                <div className="flex w-full shrink-0 flex-col justify-center p-4 sm:p-8 lg:p-10">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-base font-semibold text-[#0B0F19]">Workspace Analytics &amp; Search</h3>
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569]">
                      <Search className="h-3.5 w-3.5" />
                      Private company search
                    </span>
                  </div>
                  <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[#475569]">
                    Track processed bills, pending reviews, and monthly totals from your real uploaded documents — and find any past vendor invoice in seconds.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. INDIAN TEAM ROLE HIGHLIGHT (SMOOTH HORIZONTAL SLIDE) */}
      <section className="w-full border-b border-[#E5E7EB] bg-[#F8FAFC]">
        <div className="mx-4 border-x border-[#E5E7EB] bg-[#F8FAFC] px-4 py-14 sm:mx-7 sm:px-10 lg:px-14 lg:py-28">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-medium tracking-tight text-[#0B0F19] sm:text-4xl">
                Built for Indian Finance &amp; Ops Teams
              </h2>
              <p className="mt-2 text-sm text-[#475569] sm:text-base">
                One shared workflow for controllers, AP reviewers, and branch operations.
              </p>
            </div>
            <Link to="/solutions">
              <Button size="md" className="rounded-none px-5">
                Explore Solutions
              </Button>
            </Link>
          </div>

          <div className="mt-8 grid grid-cols-1 divide-y divide-[#E5E7EB] border border-b-0 border-[#E5E7EB] bg-white sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            {TEAM_ROLE_KEYS.map((key) => {
              const active = teamTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTeamTab(key)}
                  className={`px-4 py-3.5 text-xs font-semibold transition-colors duration-200 sm:py-4 sm:text-sm ${
                    active
                      ? 'bg-[#F8FAFC] text-[#0B0F19] shadow-[inset_0_-2px_0_#0B0F19]'
                      : 'text-[#64748B] hover:text-[#0B0F19]'
                  }`}
                >
                  {TEAM_ROLES[key].tabLabel}
                </button>
              );
            })}
          </div>

          <div className="grid overflow-hidden border border-[#E5E7EB] bg-white lg:grid-cols-12">
            {/* Smooth horizontal sliding left content */}
            <div className="overflow-hidden lg:col-span-7">
              <div
                className="flex h-full transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                style={{ transform: `translateX(-${teamIdx * 100}%)` }}
              >
                {TEAM_ROLE_KEYS.map((key) => {
                  const role = TEAM_ROLES[key];
                  return (
                    <div key={key} className="flex w-full shrink-0 flex-col justify-between p-5 sm:p-8 lg:p-10">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                          {role.roleTitle}
                        </p>
                        <p className="mt-4 text-lg font-medium leading-snug text-[#0B0F19] sm:min-h-[64px] sm:text-xl">
                          {role.headline}
                        </p>
                        <ul className="mt-6 space-y-3 text-sm text-[#475569]">
                          {role.points.map((pt) => (
                            <li key={pt} className="flex items-start gap-2.5">
                              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                              <span>{pt}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="mt-8 grid grid-cols-1 divide-y divide-[#E5E7EB] border border-[#E5E7EB] bg-[#F8FAFC] sm:grid-cols-2 sm:divide-x sm:divide-y-0">
                        <div className="px-5 py-4">
                          <p className="text-xs text-[#64748B]">{role.metricA.label}</p>
                          <p className="mt-1 text-base font-bold text-[#0B0F19]">{role.metricA.value}</p>
                        </div>
                        <div className="px-5 py-4">
                          <p className="text-xs text-[#64748B]">{role.metricB.label}</p>
                          <p className="mt-1 text-base font-bold text-[#0B0F19]">{role.metricB.value}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="relative min-h-[340px] bg-gradient-to-br from-[#EFF6FF] to-[#DBEAFE] lg:col-span-5 lg:border-l lg:border-[#E5E7EB]">
              <img
                src="/images/indian-controller.jpg"
                alt="Indian finance specialist reviewing invoice intelligence workspace"
                className="h-full max-h-[420px] w-full object-cover object-top"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 7. COMMON QUESTIONS BAND */}
      <section className="w-full border-b border-[#E5E7EB] bg-white">
        <div className="mx-4 border-x border-[#E5E7EB] bg-white px-4 py-14 sm:mx-7 sm:px-10 lg:px-14 lg:py-24">
          <h2 className="text-2xl font-medium text-[#0B0F19] sm:text-3xl">Common Questions</h2>
          <p className="mt-2 text-sm text-[#475569] sm:text-base">Clear answers about invoice accuracy, human approval, and workspace privacy.</p>
          <div className="mt-8 grid divide-y divide-[#E5E7EB] border border-[#E5E7EB] bg-white md:grid-cols-2 md:divide-x">
            {STATIC_FAQS.map((faq) => (
              <div key={faq.q} className="p-5 sm:p-7">
                <h3 className="text-base font-semibold text-[#0B0F19]">{faq.q}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#475569]">{faq.a}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. FINAL DARK-NAVY PRISM BAR CTA BAND */}
      <section className="relative w-full overflow-hidden bg-[#040B1B] text-center">
        <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 bottom-0 flex justify-between">
          <div className="flex items-end">
            <span className="h-72 w-2.5 bg-gradient-to-t from-[#A3E635] via-[#38BDF8] to-[#2563EB] sm:w-12 lg:w-16" />
            <span className="hidden h-52 w-12 bg-gradient-to-t from-[#A3E635] via-[#0EA5E9] to-transparent sm:block lg:w-16" />
            <span className="hidden h-32 w-12 bg-gradient-to-t from-[#A3E635]/90 via-[#38BDF8]/50 to-transparent md:block lg:w-16" />
          </div>
          <div className="flex items-end">
            <span className="hidden h-32 w-12 bg-gradient-to-t from-[#A3E635]/90 via-[#38BDF8]/50 to-transparent md:block lg:w-16" />
            <span className="hidden h-52 w-12 bg-gradient-to-t from-[#A3E635] via-[#0EA5E9] to-transparent sm:block lg:w-16" />
            <span className="h-72 w-2.5 bg-gradient-to-t from-[#A3E635] via-[#38BDF8] to-[#2563EB] sm:w-12 lg:w-16" />
          </div>
        </div>

        <div className="relative mx-4 border-x border-white/15 px-6 py-16 sm:mx-7 sm:px-10 sm:py-28">
          <div className="mx-auto max-w-2xl">
            <h2 className="text-2xl font-medium tracking-tight text-white sm:text-5xl">
              Verify every invoice before it enters your books.
            </h2>
            <p className="mt-4 text-sm text-slate-300 sm:text-lg">
              Create your workspace, upload a sample invoice, and review clean verified totals in minutes.
            </p>
            <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row sm:gap-4">
              <Link to="/register" className="w-full sm:w-auto">
                <Button size="lg" className="w-full rounded-none px-8 py-4 text-sm sm:w-auto sm:text-base">
                  Create Free Workspace
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link to="/docs" className="w-full sm:w-auto">
                <Button size="lg" variant="outline" className="w-full rounded-none border-white/25 bg-white px-8 py-4 text-sm text-[#0B0F19] hover:bg-slate-100 sm:w-auto sm:text-base">
                  Read Docs
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
