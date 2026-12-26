import React from 'react';
import {
  Check,
  FileCheck2,
  ScanText,
  ShieldCheck,
  UploadCloud,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Logo } from '../../components/ui/Logo';

const AUTH_HIGHLIGHTS = [
  {
    icon: UploadCloud,
    title: 'Upload vendor bills cleanly.',
    desc: 'Drop PDF, PNG, or JPG invoices with automatic duplicate detection.',
  },
  {
    icon: ScanText,
    title: 'Extract line items automatically.',
    desc: 'Read vendor details, GSTIN, dates, and row amounts into clean records.',
  },
  {
    icon: ShieldCheck,
    title: 'Verify every math total.',
    desc: 'Confirm subtotals, GST tax, and due dates before any export.',
  },
  {
    icon: FileCheck2,
    title: 'Approve side-by-side.',
    desc: 'Compare flagged fields beside the original PDF with full audit logs.',
  },
];

interface AuthSplitShellProps {
  title: string;
  subtitle: string;
  activeTab?: 'login' | 'register';
  children: React.ReactNode;
}

/** Shared two-column split authentication layout without marketing navbar or footer. */
export function AuthSplitShell({
  title,
  subtitle,
  activeTab,
  children,
}: AuthSplitShellProps) {
  return (
    <div className="flex min-h-screen w-full bg-white text-[#0B0F19] lg:h-screen lg:overflow-hidden">
      {/* Left 50% Fixed-Height Showcase Panel (never scrolls up/down on desktop) */}
      <aside className="relative hidden w-1/2 flex-col justify-between overflow-hidden border-r border-[#E5E7EB] bg-gradient-to-br from-[#F8FAFC] via-[#EFF6FF] to-[#E0F2FE] p-8 text-[#0B0F19] lg:flex lg:h-screen xl:p-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-[#BAE6FD]/40 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-24 left-10 h-64 w-64 rounded-full bg-[#DBEAFE]/60 blur-3xl"
        />

        <div className="relative">
          <Logo to="/" size="lg" />

          <h2 className="mt-8 max-w-lg text-2xl font-semibold leading-[1.15] tracking-tight text-[#0B0F19] xl:text-[2.25rem]">
            Verify every invoice &amp; automate your finance approvals
          </h2>

          <div className="mt-8 space-y-4">
            {AUTH_HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="flex items-start gap-3.5">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center border border-[#DBEAFE] bg-white text-[#2563EB] shadow-2xs">
                    <Icon className="h-4 w-4" />
                  </div>
                  <p className="text-xs leading-relaxed text-[#475569] xl:text-sm">
                    <strong className="font-semibold text-[#0B0F19]">{item.title}</strong>{' '}
                    {item.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>

        <div className="relative mt-6 border-t border-[#CBD5E1]/70 pt-5">
          <div className="grid grid-cols-4 gap-4 text-left">
            <div>
              <p className="text-sm font-semibold text-[#0B0F19]">PDF · PNG</p>
              <p className="mt-0.5 text-xs text-[#64748B]">Invoice Intake</p>
            </div>
            <div>
              <p className="text-sm font-semibold text-[#0B0F19]">Math Rules</p>
              <p className="mt-0.5 text-xs text-[#64748B]">Tax &amp; Totals</p>
            </div>
            <div>
              <p className="text-sm font-semibold text-[#0B0F19]">Human Gate</p>
              <p className="mt-0.5 text-xs text-[#64748B]">Side-by-Side</p>
            </div>
            <div>
              <p className="text-sm font-semibold text-[#0B0F19]">CSV &amp; JSON</p>
              <p className="mt-0.5 text-xs text-[#64748B]">Clean Export</p>
            </div>
          </div>
          <p className="mt-4 text-xs text-[#64748B]">
            &copy; {new Date().getFullYear()} DocEvidence. All rights reserved.
          </p>
        </div>
      </aside>

      {/* Right 50% Independent Scrollable Form Column */}
      <main className="dm-scroll flex flex-1 flex-col overflow-y-auto bg-[#F8FAFC] px-4 py-8 sm:px-8">
        <div className="my-auto flex w-full flex-col items-center">
        <div className="mb-6 lg:hidden">
          <Logo to="/" size="md" />
        </div>

        <div className="w-full max-w-[440px] border border-[#E5E7EB] bg-white p-7 shadow-sm sm:p-8">
          <div className="text-center">
            <h1 className="text-2xl font-semibold tracking-tight text-[#0B0F19]">{title}</h1>
            <p className="mt-1.5 text-sm text-[#475569]">{subtitle}</p>
          </div>

          {activeTab && (
            <div className="mt-6 grid grid-cols-2 border border-[#E5E7EB] bg-[#F8FAFC] p-1">
              <Link
                to="/login"
                className={`py-2 text-center text-xs font-semibold transition-colors ${
                  activeTab === 'login'
                    ? 'bg-white text-[#0B0F19] shadow-2xs'
                    : 'text-[#64748B] hover:text-[#0B0F19]'
                }`}
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className={`py-2 text-center text-xs font-semibold transition-colors ${
                  activeTab === 'register'
                    ? 'bg-white text-[#0B0F19] shadow-2xs'
                    : 'text-[#64748B] hover:text-[#0B0F19]'
                }`}
              >
                Sign Up
              </Link>
            </div>
          )}

          {children}
        </div>

        <p className="mt-5 max-w-[440px] text-center text-xs text-[#64748B]">
          By continuing, you agree to our{' '}
          <Link to="/about#terms" className="font-medium text-[#0B0F19] underline">
            Terms &amp; Conditions
          </Link>{' '}
          and{' '}
          <Link to="/about#privacy" className="font-medium text-[#0B0F19] underline">
            Privacy Policy
          </Link>
          .
        </p>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-5 text-xs text-[#475569]">
          <span className="inline-flex items-center gap-1.5">
            <Check className="h-3.5 w-3.5 text-emerald-600" />
            Instant workspace setup
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Check className="h-3.5 w-3.5 text-emerald-600" />
            Private company storage
          </span>
        </div>
        </div>
      </main>
    </div>
  );
}
