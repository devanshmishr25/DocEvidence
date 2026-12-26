import {
  ArrowRight,
  BarChart3,
  FileCheck2,
  FileSpreadsheet,
  ScanText,
  ShieldCheck,
  UploadCloud,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';

const CAPABILITIES = [
  {
    id: 'upload',
    icon: UploadCloud,
    title: 'Private Invoice Intake',
    desc: 'Upload single or batch PDF, PNG, and JPG bills with automatic duplicate detection and private company storage.',
  },
  {
    id: 'extraction',
    icon: ScanText,
    title: 'OCR & Field Extraction',
    desc: 'Read digital invoices and scanned phone photos into clean vendor names, GSTIN, invoice dates, totals, and line items.',
  },
  {
    id: 'validation',
    icon: ShieldCheck,
    title: 'Automated Math & Tax Checks',
    desc: 'Verify every row quantity times rate, subtotal, GST tax amount, date order, and duplicate bill numbers automatically.',
  },
  {
    id: 'review',
    icon: FileCheck2,
    title: 'Side-by-Side Human Review',
    desc: 'Compare extracted values next to the original bill, edit any field with full version history, and approve explicitly.',
  },
  {
    id: 'export',
    icon: FileSpreadsheet,
    title: 'Clean Accounting Exports',
    desc: 'Download verified invoices as ready-to-import CSV spreadsheets or structured JSON, or sync approvals downstream.',
  },
  {
    id: 'analytics',
    icon: BarChart3,
    title: 'Workspace Analytics & Search',
    desc: 'Monitor processed invoices, review queues, and spend totals from real workspace records, and search bills anytime.',
  },
];

export function ProductPage() {
  return (
    <div className="w-full bg-white text-[#0B0F19]">
      {/* Page Header Band */}
      <section className="w-full border-b border-[#E5E7EB] bg-white">
        <div className="mx-4 border-x border-[#E5E7EB] px-4 py-14 sm:mx-7 sm:px-10 sm:py-20 lg:px-14">
          <div className="max-w-3xl">
            <img
              src="/images/brand-icon.png"
              alt="DocEvidence"
              className="h-9 w-auto select-none object-contain"
            />
            <h1 className="mt-5 text-3xl font-medium tracking-[-0.03em] text-[#0B0F19] sm:text-5xl lg:leading-[1.08]">
              Every Stage of Invoice Intelligence
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[#475569] sm:text-lg">
              Built for finance teams that want automated speed without sacrificing math accuracy or human sign-off.
            </p>
          </div>
        </div>
      </section>

      {/* 6-Cell Hairline Grid */}
      <section className="w-full border-b border-[#E5E7EB] bg-white">
        <div className="mx-4 border-x border-[#E5E7EB] sm:mx-7">
          <div className="grid divide-y divide-[#E5E7EB] sm:grid-cols-2 lg:grid-cols-3 lg:divide-x">
            {CAPABILITIES.map((cap) => (
              <div
                key={cap.id}
                id={cap.id}
                className="bg-white p-6 transition-colors hover:bg-[#F8FAFC] sm:p-8 lg:p-10"
              >
                <div className="flex h-10 w-10 items-center justify-center bg-[#F1F5F9] text-[#2563EB]">
                  <cap.icon className="h-5 w-5" />
                </div>
                <h2 className="mt-5 text-lg font-semibold text-[#0B0F19]">{cap.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-[#475569]">{cap.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final Contrast CTA Band */}
      <section className="relative w-full overflow-hidden bg-[#040B1B] text-center">
        <div className="mx-4 border-x border-white/15 px-6 py-16 sm:mx-7 sm:px-10 sm:py-24">
          <div className="mx-auto max-w-2xl">
            <h2 className="text-2xl font-medium tracking-tight text-white sm:text-4xl">
              Test your first invoice end-to-end.
            </h2>
            <p className="mt-3 text-base text-slate-300">
              Create a free workspace, upload a sample PDF bill, and inspect every check side-by-side.
            </p>
            <div className="mt-7 flex flex-wrap justify-center gap-4">
              <Link to="/register">
                <Button size="lg" className="rounded-none px-8 py-4 text-base">
                  Get Started
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
