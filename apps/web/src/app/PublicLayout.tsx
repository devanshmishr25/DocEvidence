import React, { useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  Code2,
  Cpu,
  FileCheck2,
  FileSpreadsheet,
  Layers,
  Menu,
  ScanText,
  ShieldCheck,
  Webhook,
  X,
} from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Logo } from '../components/ui/Logo';
import { useAuth } from '../lib/auth-context';

interface MegaItem {
  label: string;
  to: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor: string;
}

interface DropdownGroup {
  label: string;
  heading: string;
  items: MegaItem[];
}

const DROPDOWNS: DropdownGroup[] = [
  {
    label: 'Product',
    heading: 'PLATFORM',
    items: [
      {
        label: 'Document Intake',
        to: '/product',
        description: 'Validate PDF & image uploads with private MinIO storage',
        icon: Layers,
        iconColor: 'text-[#2563EB]',
      },
      {
        label: 'OCR & Schema Mapping',
        to: '/product#extraction',
        description: 'Extract vendor, tax ID, and line items into typed JSON',
        icon: ScanText,
        iconColor: 'text-[#0EA5E9]',
      },
      {
        label: 'Math & Review Queue',
        to: '/product#review',
        description: 'Verify totals in code and sign off side-by-side',
        icon: FileCheck2,
        iconColor: 'text-emerald-600',
      },
      {
        label: 'Background Workers',
        to: '/product',
        description: 'Redis + BullMQ retries with live stage notifications',
        icon: Cpu,
        iconColor: 'text-[#4F46E5]',
      },
      {
        label: 'Structured Exports',
        to: '/product',
        description: 'Download approved invoice JSON and line-item CSV',
        icon: FileSpreadsheet,
        iconColor: 'text-[#2563EB]',
      },
      {
        label: 'Security Guardrails',
        to: '/product',
        description: 'Strict tenant isolation and prompt-injection checks',
        icon: ShieldCheck,
        iconColor: 'text-emerald-600',
      },
    ],
  },
  {
    label: 'Solutions',
    heading: 'SOLUTIONS',
    items: [
      {
        label: 'Finance & Accounting',
        to: '/solutions#finance',
        description: 'Automate vendor bill verification and tax math checks',
        icon: FileSpreadsheet,
        iconColor: 'text-[#2563EB]',
      },
      {
        label: 'Operations & AP Teams',
        to: '/solutions#operations',
        description: 'Spot duplicate invoices and route exceptions quickly',
        icon: FileCheck2,
        iconColor: 'text-emerald-600',
      },
      {
        label: 'ERP & Webhook Flows',
        to: '/solutions#automation',
        description: 'Deliver approved payloads over signed HMAC webhooks',
        icon: Webhook,
        iconColor: 'text-[#0EA5E9]',
      },
    ],
  },
  {
    label: 'Resources',
    heading: 'RESOURCES',
    items: [
      {
        label: 'Getting Started',
        to: '/docs',
        description: 'Workspace setup and first invoice upload guide',
        icon: BookOpen,
        iconColor: 'text-[#2563EB]',
      },
      {
        label: 'Developer API v1',
        to: '/docs#api',
        description: 'Hashed API keys, /api/v1 routes, and webhook verification',
        icon: Code2,
        iconColor: 'text-[#0EA5E9]',
      },
      {
        label: 'About DocEvidence',
        to: '/about',
        description: 'Engineering architecture and validation guarantees',
        icon: ShieldCheck,
        iconColor: 'text-emerald-600',
      },
    ],
  },
];

export function PublicLayout() {
  const { user } = useAuth();
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeGroup = DROPDOWNS.find((g) => g.label === openMenu) ?? null;

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#0F172A]">
      <header
        className="sticky top-0 z-40 border-b border-[#E5E7EB] bg-white/95 backdrop-blur-sm"
        onMouseLeave={() => setOpenMenu(null)}
      >
        <div className="mx-4 flex h-[80px] items-center justify-between px-4 sm:mx-7 sm:px-8 lg:px-10">
          <Logo to="/" size="lg" />

          {/* Right-aligned Gallabox-style Nav + Login + Sharp CTA */}
          <div className="hidden items-center gap-6 lg:flex">
            <nav aria-label="Primary" className="flex items-center gap-1">
              <NavLink
                to="/"
                onMouseEnter={() => setOpenMenu(null)}
                className={({ isActive }) =>
                  `px-3 py-2 text-sm font-medium transition-colors ${isActive
                    ? 'text-[#0B0F19] underline decoration-[#0B0F19] underline-offset-8'
                    : 'text-[#475569] hover:text-[#0B0F19]'
                  }`
                }
              >
                Home
              </NavLink>

              {DROPDOWNS.map((group) => {
                const isOpen = openMenu === group.label;
                return (
                  <button
                    key={group.label}
                    type="button"
                    onMouseEnter={() => setOpenMenu(group.label)}
                    onClick={() => setOpenMenu((cur) => (cur === group.label ? null : group.label))}
                    className={`inline-flex items-center gap-1 px-3 py-2 text-sm font-medium transition-colors ${isOpen ? 'text-[#0B0F19]' : 'text-[#475569] hover:text-[#0B0F19]'
                      }`}
                  >
                    {group.label}
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-4">
              {user ? (
                <Link to="/app">
                  <Button size="md" className="rounded-none px-5">
                    Open Dashboard
                  </Button>
                </Link>
              ) : (
                <>
                  <Link
                    to="/login"
                    className="px-2 py-2 text-sm font-medium text-[#0B0F19] transition-colors hover:text-[#475569]"
                  >
                    Login
                  </Link>
                  <Link to="/register">
                    <Button size="md" className="rounded-none px-6 py-2.5">
                      Sign Up
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            className="rounded-lg p-2 text-[#64748B] hover:bg-slate-100 lg:hidden"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {/* Full-Width Gallabox-Style Mega Dropdown Bar with crisp top divider line */}
        {activeGroup && (
          <div className="absolute left-0 right-0 top-full hidden border-t border-b border-[#E5E7EB] bg-white shadow-xl shadow-slate-900/5 lg:block">
            <div className="mx-4 border-x border-[#E5E7EB] px-8 py-8 sm:mx-7 lg:px-10">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#64748B]">
                {activeGroup.heading}
              </p>

              <div className="mt-5 grid grid-cols-3 gap-x-8 gap-y-6">
                {activeGroup.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.label}
                      to={item.to}
                      onClick={() => setOpenMenu(null)}
                      className="group flex items-start gap-3.5 p-2 transition-colors hover:bg-[#F8FAFC]"
                    >
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center border border-[#E5E7EB] bg-white shadow-2xs transition-colors group-hover:border-[#BFDBFE]">
                        <Icon className={`h-5 w-5 ${item.iconColor}`} />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-[#0B0F19]">
                          {item.label}
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-[#64748B]">
                          {item.description}
                        </p>
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Mobile Right-to-Left Slide-Out Navigation Drawer */}
      <div
        aria-hidden={!mobileOpen}
        onClick={() => setMobileOpen(false)}
        className={`fixed inset-0 z-50 bg-slate-900/35 backdrop-blur-[1px] transition-opacity duration-300 lg:hidden ${
          mobileOpen ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />
      <aside
        aria-label="Mobile Navigation"
        aria-hidden={!mobileOpen}
        className={`fixed inset-y-0 right-0 z-50 flex w-[82%] max-w-[320px] flex-col border-l border-[#E5E7EB] bg-white shadow-2xl transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] lg:hidden ${
          mobileOpen ? 'translate-x-0' : 'translate-x-full'
        }`}
      >
        <div className="flex h-20 shrink-0 items-center justify-between border-b border-[#E5E7EB] px-5">
          <Logo to="/" size="sm" />
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation menu"
            className="flex h-9 w-9 items-center justify-center border border-[#E5E7EB] bg-white text-[#0B0F19] hover:bg-[#F8FAFC]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="dm-scroll flex-1 divide-y divide-[#E5E7EB] overflow-y-auto px-5 py-2">
          {[
            { label: 'Home', to: '/' },
            { label: 'Product', to: '/product' },
            { label: 'Solutions', to: '/solutions' },
            { label: 'Resources', to: '/docs' },
            { label: 'About', to: '/about' },
          ].map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className="flex items-center justify-between py-4 text-sm font-medium text-[#0B0F19] transition-colors hover:text-[#2563EB]"
            >
              <span>{item.label}</span>
              <ChevronDown className="h-3.5 w-3.5 -rotate-90 text-[#94A3B8]" />
            </Link>
          ))}
        </nav>

        <div className="shrink-0 border-t border-[#E5E7EB] bg-[#F8FAFC] p-5">
          <div className="flex gap-2.5">
            {user ? (
              <Link to="/app" className="w-full" onClick={() => setMobileOpen(false)}>
                <Button className="w-full rounded-none">Open Dashboard</Button>
              </Link>
            ) : (
              <>
                <Link to="/login" className="flex-1" onClick={() => setMobileOpen(false)}>
                  <Button variant="outline" className="w-full rounded-none">
                    Login
                  </Button>
                </Link>
                <Link to="/register" className="flex-1" onClick={() => setMobileOpen(false)}>
                  <Button className="w-full rounded-none">Sign Up</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </aside>

      <main className="flex-1">
        <Outlet />
      </main>

      {/* Light Full-Width Gallabox-Hierarchy Footer with rail-to-rail dividers */}
      <footer className="border-t border-[#E5E7EB] bg-white text-[#0F172A]">
        <div className="mx-4 border-x border-[#E5E7EB] sm:mx-7">
          {/* 5-Column Top Directory */}
          <div className="grid gap-10 px-4 py-14 sm:grid-cols-2 sm:px-8 lg:grid-cols-5 lg:px-10">
            <div className="lg:col-span-1">
              <Logo to="/" size="lg" />
              <p className="mt-4 text-sm leading-relaxed text-[#475569]">
                Invoice intelligence workspace with private document storage, automated math verification,
                and side-by-side human sign-off.
              </p>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#0F172A]">Platform</h4>
              <ul className="mt-4 space-y-2.5 text-sm text-[#475569]">
                <li><Link to="/product" className="transition-colors hover:text-[#0B0F19]">Product Overview</Link></li>
                <li><Link to="/product#extraction" className="transition-colors hover:text-[#0B0F19]">OCR &amp; Extraction</Link></li>
                <li><Link to="/product#review" className="transition-colors hover:text-[#0B0F19]">Validation &amp; Review</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#0F172A]">Solutions</h4>
              <ul className="mt-4 space-y-2.5 text-sm text-[#475569]">
                <li><Link to="/solutions#finance" className="transition-colors hover:text-[#0B0F19]">Finance &amp; Accounting</Link></li>
                <li><Link to="/solutions#operations" className="transition-colors hover:text-[#0B0F19]">Operations &amp; AP</Link></li>
                <li><Link to="/solutions#automation" className="transition-colors hover:text-[#0B0F19]">ERP &amp; Webhooks</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#0F172A]">Resources</h4>
              <ul className="mt-4 space-y-2.5 text-sm text-[#475569]">
                <li><Link to="/docs" className="transition-colors hover:text-[#0B0F19]">Getting Started</Link></li>
                <li><Link to="/docs#api" className="transition-colors hover:text-[#0B0F19]">Developer API v1</Link></li>
                <li><Link to="/about" className="transition-colors hover:text-[#0B0F19]">About DocEvidence</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#0F172A]">Workspace</h4>
              <ul className="mt-4 space-y-2.5 text-sm text-[#475569]">
                <li><Link to="/login" className="transition-colors hover:text-[#0B0F19]">Sign In</Link></li>
                <li><Link to="/register" className="transition-colors hover:text-[#0B0F19]">Create Account</Link></li>
              </ul>
            </div>
          </div>

          {/* Middle Safeguards & Quick Links Strip touching both vertical rails */}
          <div className="flex flex-wrap items-center justify-between gap-6 border-y border-[#E5E7EB] px-4 py-6 sm:px-8 lg:px-10">
            <div>
              <p className="text-xs font-semibold text-[#0F172A]">Built-In Safeguards</p>
              <div className="mt-2 flex flex-wrap gap-2 text-xs text-[#475569]">
                <span className="border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-1 font-medium">
                  Company-Isolated Workspaces
                </span>
                <span className="border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-1 font-medium">
                  Private Document Vault
                </span>
                <span className="border border-[#E5E7EB] bg-[#F8FAFC] px-2.5 py-1 font-medium">
                  Complete Audit History
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/docs"
                className="border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:border-[#0B0F19]"
              >
                Documentation
              </Link>
              <Link
                to="/register"
                className="bg-[#0B0F19] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1E293B]"
              >
                Launch Workspace
              </Link>
            </div>
          </div>

          {/* Bottom Legal & Copyright Bar touching both vertical rails */}
          <div className="flex flex-wrap items-center justify-between gap-4 px-4 py-6 text-xs text-[#64748B] sm:px-8 lg:px-10">
            <p>&copy; {new Date().getFullYear()} DocEvidence. All rights reserved.</p>
            <div className="flex flex-wrap items-center gap-6">
              <Link to="/about#privacy" className="transition-colors hover:text-[#0F172A]">
                Privacy Policy
              </Link>
              <Link to="/about#terms" className="transition-colors hover:text-[#0F172A]">
                Terms &amp; Conditions
              </Link>
              <Link to="/about#security" className="transition-colors hover:text-[#0F172A]">
                Security Policy
              </Link>
              <Link to="/docs#api" className="transition-colors hover:text-[#0F172A]">
                API Reference
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
