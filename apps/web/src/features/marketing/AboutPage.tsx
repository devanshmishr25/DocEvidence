import { CheckCircle2 } from 'lucide-react';

export function AboutPage() {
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
              Trustworthy Invoice Intelligence
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[#475569] sm:text-lg">
              DocEvidence pairs automated invoice reading with strict math verification and human sign-off so finance teams never have to blindly trust raw AI output.
            </p>
          </div>
        </div>
      </section>

      {/* 2-Column Split Principles */}
      <section className="w-full border-b border-[#E5E7EB] bg-white">
        <div className="mx-4 border-x border-[#E5E7EB] sm:mx-7">
          <div className="grid divide-y divide-[#E5E7EB] md:grid-cols-2 md:divide-x md:divide-y-0">
            <div className="p-6 sm:p-8 lg:p-12">
              <h2 className="text-xl font-semibold text-[#0B0F19]">The Problem We Solve</h2>
              <p className="mt-3 text-sm leading-relaxed text-[#475569]">
                Finance teams receive supplier bills as inconsistent PDFs and scans. Manual typing takes hours, while simple AI tools quietly invent missing figures or miss arithmetic errors. DocEvidence verifies every calculation and keeps every edit auditable next to the original bill.
              </p>
            </div>
            <div className="p-6 sm:p-8 lg:p-12">
              <h2 className="text-xl font-semibold text-[#0B0F19]">Core Principles</h2>
              <ul className="mt-4 space-y-3 text-sm text-[#475569]">
                {[
                  'Strict workspace isolation between organizations.',
                  'Unreadable or missing fields stay blank for honest human review.',
                  'Complete revision history and audit logs for every edit and approval.',
                  'No extraction is ever marked approved without human confirmation.',
                ].map((pt) => (
                  <li key={pt} className="flex items-start gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Policies Grid matching Footer legal links */}
      <section className="w-full border-b border-[#E5E7EB] bg-[#F8FAFC]">
        <div className="mx-4 border-x border-[#E5E7EB] sm:mx-7">
          <div className="grid divide-y divide-[#E5E7EB] md:grid-cols-3 md:divide-x md:divide-y-0">
            <div id="privacy" className="bg-white p-6 sm:p-8 lg:p-10">
              <h3 className="text-base font-semibold text-[#0B0F19]">Privacy Policy</h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#475569]">
                Uploaded invoices belong strictly to your organization workspace. Documents are stored privately and never shared across organizations.
              </p>
            </div>
            <div id="security" className="bg-white p-6 sm:p-8 lg:p-10">
              <h3 className="text-base font-semibold text-[#0B0F19]">Security Policy</h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#475569]">
                All uploads pass file verification, API credentials stay server-side, and uploaded document text is isolated from system controls.
              </p>
            </div>
            <div id="terms" className="bg-white p-6 sm:p-8 lg:p-10">
              <h3 className="text-base font-semibold text-[#0B0F19]">Terms &amp; Conditions</h3>
              <p className="mt-2.5 text-sm leading-relaxed text-[#475569]">
                Automated extractions assist your workflow; authorized organization reviewers remain responsible for final sign-off before export.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
