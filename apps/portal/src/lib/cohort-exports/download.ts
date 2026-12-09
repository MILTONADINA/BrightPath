import { createCohortExportRetrieval, readCohortExportChunk } from './api';
import { CohortExportDownloadError } from './errors';
import type { CohortExportJob } from './types';
import { buildCsv, parseCsvArtifact } from '@/lib/csv/serializeCsv';
import { createCsvBlob, downloadBlob, type ExportFile } from '@/lib/exports/portal-export';

/**
 * BPB-API-COHORT-EXPORT US-52.3 / FR-012 / FR-014 download path.
 *
 * 1. POST /exports/:id/retrievals obtains a one-purpose PROXY grant (the backend
 *    re-validates requester, purpose, recipient, scope, retention and artifact, and
 *    commits the disclosure receipt before the grant).
 * 2. GET /exports/:id/content reads chunk 0..n; the backend re-authorizes before every
 *    chunk, so a revocation stops the read at the next boundary.
 * 3. Only when every chunk arrived and the last one is marked last are the bytes handed
 *    to the browser as one file. On ANY error the buffered chunks are dropped and no
 *    file is saved: no partial bytes, no retry from a cached grant.
 *
 * The grant id lives only in this function's locals. It is never logged, cached,
 * persisted (no storage, no query cache, no URL bar) and never reused after return.
 */

/** Backend CohortExportContentQueryDto chunk upper bound. */
export const COHORT_EXPORT_MAX_CHUNKS = 1_000_000;

export interface CohortExportDownloadDeps {
  retrieve: typeof createCohortExportRetrieval;
  readChunk: typeof readCohortExportChunk;
  save: (bytes: ExportFile, filename: string) => void;
}

export function saveBlobToDevice(bytes: ExportFile, filename: string): void {
  return downloadBlob(bytes, filename);
}

const DEFAULT_DEPS: CohortExportDownloadDeps = {
  retrieve: createCohortExportRetrieval,
  readChunk: readCohortExportChunk,
  save: saveBlobToDevice,
};

export function cohortExportFilename(job: Pick<CohortExportJob, 'id' | 'purpose'>): string {
  return `export-${job.purpose.toLowerCase()}-${job.id.slice(0, 8)}.csv`;
}

/**
 * Retrieve and save one export. `intentId` is the caller's per-intent key (reused on
 * retry, so a lost grant response replays the same grant within its lifetime).
 */
export async function downloadCohortExport(
  job: Pick<CohortExportJob, 'id' | 'purpose'>,
  intentId: string,
  deps: CohortExportDownloadDeps = DEFAULT_DEPS
): Promise<void> {
  const grant = await deps.retrieve(job.id, job.purpose, intentId);
  if (grant.grant_kind !== 'PROXY') {
    throw new CohortExportDownloadError('unsupported grant kind');
  }
  let chunks: ArrayBuffer[] = [];
  try {
    for (let index = 0; index < COHORT_EXPORT_MAX_CHUNKS; index += 1) {
      const { bytes, last } = await deps.readChunk(job.id, grant.retrieval_id, index);
      if (last === null) {
        throw new CohortExportDownloadError('chunk boundary unknown');
      }
      chunks.push(bytes);
      if (last) {
        const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
        const text =
          chunks.map((chunk) => decoder.decode(chunk, { stream: true })).join('') +
          decoder.decode();
        const content = buildCsv(parseCsvArtifact(text));
        const file = createCsvBlob(content, {}, 'text/csv;charset=utf-8');
        chunks = [];
        deps.save(file, cohortExportFilename(job));
        return;
      }
    }
    throw new CohortExportDownloadError('chunk limit reached');
  } finally {
    // Drop every buffered byte on success or failure; nothing outlives this call.
    chunks = [];
  }
}
