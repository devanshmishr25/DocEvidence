import { ArrowRight, CheckCircle2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';

const SOLUTIONS = [
  {
    id: 'finance',
    title: 'Finance & Accounting',
    summary:
      'Capture vendor GST bills cleanly, verify line-item math and tax totals automatically, catch duplicate bills, and export approved records for your books.',
    points: ['Line-item and tax arithmetic verification', 'Complete approval history for audits'],
  },
  {
    id: 'operations',
    title: 'Operations & AP Teams',
    summary:
      'Stop manually re-typing supplier PDFs across branches. Monitor processing progress in one place and resolve exceptions fast.',
    points: ['Centralized Review Queue for flagged fields', 'Clear status visibility on every uploaded bill'],
  },
  {
    id: 'verification',
    title: 'Document Verification',
    summary:
      'Never blindly trust automated extraction. Reviewers inspect uncertain values directly alongside the original invoice page.',
    points: ['Original bill displayed side-by-side', 'Saved edit versions with reviewer notes'],
  },
  {
    id: 'automation',
    title: 'Connected ERP Workflows',
    summary:
      'Connect approved invoice outputs directly into your accounting or ERP tools using clean CSV, JSON, or automatic sync events.',
    points: ['Export-ready CSV spreadsheets & JSON files', 'Automatic sync notifications on approval'],
  },
];

export function SolutionsPage() {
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
              Built for Real Finance &amp; Ops Teams
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[#475569] sm:text-lg">
              Streamline vendor invoice intake, math checking, and team approvals across your organization.
            </p>
          </div>
        </div>
      </section>

      {/* 2x2 Hairline Solutions Grid */}
      <section className="w-full border-b border-[#E5E7EB] bg-white">
        <div className="mx-4 border-x border-[#E5E7EB] sm:mx-7">
          <div className="grid divide-y divide-[#E5E7EB] md:grid-cols-2 md:divide-x">
            {SOLUTIONS.map((sol) => (
              <div
                key={sol.id}
                id={sol.id}
                className="bg-white p-6 transition-colors hover:bg-[#F8FAFC] sm:p-8 lg:p-12"
              >
                <h2 className="text-xl font-semibold text-[#0B0F19]">{sol.title}</h2>
                <p className="mt-3 text-sm leading-relaxed text-[#475569]">{sol.summary}</p>
                <ul className="mt-5 space-y-2.5 text-sm font-medium text-[#0B0F19]">
                  {sol.points.map((pt) => (
                    <li key={pt} className="flex items-center gap-2.5">
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Contrast CTA */}
      <section className="w-full bg-[#040B1B] text-center">
        <div className="mx-4 border-x border-white/15 px-6 py-16 sm:mx-7 sm:px-10 sm:py-24">
          <div className="mx-auto max-w-2xl">
            <h2 className="text-2xl font-medium tracking-tight text-white sm:text-4xl">
              Ready to streamline your vendor bills?
            </h2>
            <p className="mt-3 text-base text-slate-300">
              Start an isolated workspace for your finance team in seconds.
            </p>
            <div className="mt-7 flex justify-center">
              <Link to="/register">
                <Button size="lg" className="rounded-none px-8 py-4 text-base">
                  Create Free Workspace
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
