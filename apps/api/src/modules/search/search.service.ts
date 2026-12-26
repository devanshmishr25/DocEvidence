import type { RagQuestionInput, SemanticSearchInput } from '@documind/contracts';
import { prisma } from '../../database/prisma';
import { getAiServiceClient } from '../processing/ai-client';

function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    const va = a[i] ?? 0;
    const vb = b[i] ?? 0;
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export class SearchService {
  async semanticSearch(organizationId: string, input: SemanticSearchInput) {
    const chunks = await prisma.documentChunk.findMany({
      where: {
        organizationId,
        document: { deletedAt: null },
      },
      include: {
        document: { select: { id: true, title: true, status: true, documentType: true } },
      },
      take: 300,
    });

    if (chunks.length === 0) {
      return { searchMode: 'keyword_fallback' as const, results: [] };
    }

    const hasEmbeddings = chunks.some((c) => Array.isArray(c.embeddingJson));
    if (hasEmbeddings) {
      try {
        const [queryVector] = await getAiServiceClient().embedTexts([input.query]);
        if (queryVector && queryVector.length > 0) {
          const scored = chunks
            .filter((c) => Array.isArray(c.embeddingJson))
            .map((c) => ({
              chunkId: c.id,
              documentId: c.documentId,
              documentTitle: c.document.title,
              documentStatus: c.document.status,
              pageNumber: c.pageNumber,
              excerpt: c.content.slice(0, 320),
              score: Number(
                cosineSimilarity(queryVector, c.embeddingJson as number[]).toFixed(4),
              ),
            }))
            .sort((a, b) => b.score - a.score)
            .slice(0, input.limit);

          return { searchMode: 'semantic' as const, results: scored };
        }
      } catch {
        // Fallback cleanly to keyword matching when embedding API is unavailable
      }
    }

    const terms = input.query
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length >= 2);

    const keywordRanked = chunks
      .map((c) => {
        const lower = c.content.toLowerCase();
        const hits = terms.reduce((acc, term) => acc + (lower.includes(term) ? 1 : 0), 0);
        return {
          chunkId: c.id,
          documentId: c.documentId,
          documentTitle: c.document.title,
          documentStatus: c.document.status,
          pageNumber: c.pageNumber,
          excerpt: c.content.slice(0, 320),
          score: terms.length > 0 ? Number((hits / terms.length).toFixed(4)) : 0,
        };
      })
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, input.limit);

    return { searchMode: 'keyword_fallback' as const, results: keywordRanked };
  }

  async askQuestion(organizationId: string, input: RagQuestionInput) {
    const chunks = await prisma.documentChunk.findMany({
      where: {
        organizationId,
        document: { deletedAt: null },
        ...(input.documentIds && input.documentIds.length > 0
          ? { documentId: { in: input.documentIds } }
          : {}),
      },
      include: {
        document: { select: { id: true, title: true } },
      },
      take: 50,
    });

    if (chunks.length === 0) {
      return {
        answer:
          'No processed document chunks are available in this organization yet. Upload and process an invoice first.',
        citations: [],
        provider: 'none',
        modelName: 'none',
      };
    }

    // Prefer top semantic or keyword-matched chunks within tenant boundary
    const searchOut = await this.semanticSearch(organizationId, {
      query: input.question,
      limit: 8,
    });

    const selectedChunkIds = new Set(searchOut.results.map((r) => r.chunkId));
    const contextChunks =
      selectedChunkIds.size > 0
        ? chunks.filter((c) => selectedChunkIds.has(c.id))
        : chunks.slice(0, 6);

    return getAiServiceClient().answerQuestion({
      question: input.question,
      chunks: contextChunks.map((c) => ({
        documentId: c.documentId,
        documentTitle: c.document.title,
        pageNumber: c.pageNumber,
        content: c.content,
      })),
    });
  }
}
