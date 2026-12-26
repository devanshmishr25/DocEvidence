export function ResourcesPage() {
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
              Getting Started &amp; API Reference
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[#475569] sm:text-lg">
              Practical guide for uploading invoices in the workspace, calling the REST API, and verifying webhook events.
            </p>
          </div>
        </div>
      </section>

      {/* Stacked Rail-to-Rail Guide Sections */}
      <section id="getting-started" className="w-full border-b border-[#E5E7EB] bg-white">
        <div className="mx-4 border-x border-[#E5E7EB] px-4 py-10 sm:mx-7 sm:px-10 sm:py-14 lg:px-14">
          <h2 className="text-xl font-semibold text-[#0B0F19]">1. Quickstart Workflow</h2>
          <ol className="mt-4 list-decimal space-y-2.5 pl-5 text-sm leading-relaxed text-[#475569]">
            <li>Create an account and set up your organization workspace.</li>
            <li>Upload a PDF, PNG, or JPG invoice from the Documents screen.</li>
            <li>Review extracted fields and any validation alerts side-by-side in the Review Queue.</li>
            <li>Click Approve and export clean CSV or JSON records for your accounting system.</li>
          </ol>
        </div>
      </section>

      <section id="api" className="w-full border-b border-[#E5E7EB] bg-[#F8FAFC]">
        <div className="mx-4 border-x border-[#E5E7EB] bg-[#F8FAFC] px-4 py-10 sm:mx-7 sm:px-10 sm:py-14 lg:px-14">
          <h2 className="text-xl font-semibold text-[#0B0F19]">2. REST API Overview (`/api/v1`)</h2>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#475569]">
            Authenticate with a Bearer token plus <code>X-Organization-Id</code>, or pass a scoped API key via{' '}
            <code>X-API-Key: dmk_live_...</code>.
          </p>
          <pre className="mt-5 overflow-x-auto border border-[#0B0F19] bg-[#0B0F19] p-4 font-mono text-xs text-slate-100 sm:p-5">
{`curl -X POST http://localhost:4000/api/v1/documents \\
  -H "X-API-Key: dmk_live_your_key_here" \\
  -F "files=@invoice-101.pdf"`}
          </pre>
        </div>
      </section>

      <section id="webhooks" className="w-full border-b border-[#E5E7EB] bg-white">
        <div className="mx-4 border-x border-[#E5E7EB] px-4 py-10 sm:mx-7 sm:px-10 sm:py-14 lg:px-14">
          <h2 className="text-xl font-semibold text-[#0B0F19]">3. Webhook Signature Verification</h2>
          <p className="mt-2 max-w-2xl break-words text-sm leading-relaxed text-[#475569]">
            Outbound webhook notifications include <code className="break-all">X-DocuMind-Signature: t=&lt;unix&gt;,v1=&lt;hmac&gt;</code>. Verify the HMAC-SHA256 signature of <code>{`"{timestamp}.{rawBody}"`}</code> with your endpoint secret before accepting events.
          </p>
        </div>
      </section>
    </div>
  );
}
