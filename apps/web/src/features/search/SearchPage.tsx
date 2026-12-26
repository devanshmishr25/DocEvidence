import React, { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { MessageSquare, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader } from '../../components/ui/Card';
import { StatusBadge } from '../../components/ui/StatusBadge';
import { searchApi } from '../../services/api';

export function SearchPage() {
  const [query, setQuery] = useState('');
  const [question, setQuestion] = useState('');

  const searchMutation = useMutation({
    mutationFn: (q: string) => searchApi.semantic(q, 8),
  });

  const askMutation = useMutation({
    mutationFn: (q: string) => searchApi.ask(q),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0F172A]">Search &amp; Document Q&amp;A</h1>
        <p className="text-sm text-[#64748B]">
          Tenant-isolated semantic search (with keyword fallback) and grounded multi-document Q&amp;A.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Semantic / Keyword Search */}
        <Card>
          <CardHeader
            title="Document Search"
            description="Searches indexed chunks strictly within your active organization"
          />
          <div className="space-y-4 p-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (query.trim().length >= 2) searchMutation.mutate(query.trim());
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search vendor name, GSTIN, line items..."
                className="flex-1 rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
              />
              <Button type="submit" loading={searchMutation.isPending}>
                <Search className="h-4 w-4" /> Search
              </Button>
            </form>

            {searchMutation.data && (
              <div className="space-y-3">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#64748B]">
                  Mode: {searchMutation.data.searchMode.replace(/_/g, ' ')} &bull;{' '}
                  {searchMutation.data.results.length} result(s)
                </p>
                {searchMutation.data.results.map((r) => (
                  <Link
                    key={r.chunkId}
                    to={`/app/documents/${r.documentId}`}
                    className="block rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 hover:border-[#2563EB]"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#0F172A]">
                        {r.documentTitle}
                      </span>
                      <StatusBadge status={r.documentStatus} />
                    </div>
                    <p className="mt-1.5 text-xs text-[#64748B]">{r.excerpt}</p>
                    <p className="mt-1 text-[11px] text-[#2563EB]">
                      Page {r.pageNumber} &bull; Score {r.score}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </Card>

        {/* Multi-Document RAG Q&A */}
        <Card>
          <CardHeader
            title="Ask Across Documents (RAG)"
            description="Answers strictly from retrieved organization chunks with citations"
          />
          <div className="space-y-4 p-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (question.trim().length >= 3) askMutation.mutate(question.trim());
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="e.g., What is the total GST across recent invoices?"
                className="flex-1 rounded-lg border border-[#E2E8F0] px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
              />
              <Button type="submit" loading={askMutation.isPending}>
                <MessageSquare className="h-4 w-4" /> Ask
              </Button>
            </form>

            {askMutation.isError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700">
                {askMutation.error instanceof Error
                  ? askMutation.error.message
                  : 'Unable to answer question'}
              </div>
            )}

            {askMutation.data && (
              <div className="space-y-3">
                <div className="rounded-lg border border-[#E2E8F0] bg-[#EFF6FF] p-4 text-sm text-[#0F172A]">
                  {askMutation.data.answer}
                </div>
                {askMutation.data.citations.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[#64748B]">Citations</p>
                    {askMutation.data.citations.map((c, idx) => (
                      <Link
                        key={idx}
                        to={`/app/documents/${c.documentId}`}
                        className="block rounded-lg border border-[#E2E8F0] p-2.5 text-xs hover:bg-[#F8FAFC]"
                      >
                        <p className="font-semibold text-[#0F172A]">
                          {c.documentTitle} (Page {c.pageNumber ?? 1})
                        </p>
                        <p className="mt-1 text-[#64748B]">{c.excerpt}</p>
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
