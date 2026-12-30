import { backendApi } from '@/lib/backend-api';
import { classifyLibraryError } from './library-request';

/**
 * FR-006 / FR-011 catalogue read. A title carries bibliographic fields and an
 * availability DERIVED by the backend from copies, loans and reservations
 * (FR-008); the portal never types or edits an availability number.
 */
export interface CatalogueTitle {
  id: string;
  title: string;
  author: string | null;
  isbn: string | null;
  category: string;
  language: string;
  copies_total: number;
  copies_available: number;
}

export interface CataloguePage {
  titles: CatalogueTitle[];
  nextCursor: string | null;
  total: number;
}

export type CatalogueFailure =
  | { kind: 'denied'; requestId: string | null }
  | { kind: 'offline'; requestId: null }
  | { kind: 'error'; requestId: string | null };

export const CATALOGUE_PAGE_SIZE = 25;

interface RawPage {
  data?: unknown;
  meta?: { nextCursor?: unknown; total?: unknown };
}

function isRawPage(value: unknown): value is RawPage {
  return typeof value === 'object' && value !== null;
}

/** The API returns `{data, meta}`; tolerate one extra envelope level. */
export function decodeCataloguePage(body: unknown): CataloguePage {
  let page: unknown = body;
  if (isRawPage(page) && isRawPage(page.data) && !Array.isArray(page.data)) {
    page = page.data;
  }
  if (!isRawPage(page) || !Array.isArray(page.data)) {
    throw new Error('Unexpected catalogue response');
  }
  const titles = page.data.map((row: unknown): CatalogueTitle => {
    const r = (row ?? {}) as Record<string, unknown>;
    return {
      id: String(r.id ?? ''),
      title: String(r.title ?? ''),
      author: typeof r.author === 'string' ? r.author : null,
      isbn: typeof r.isbn === 'string' ? r.isbn : null,
      category: String(r.category ?? ''),
      language: String(r.language ?? ''),
      copies_total: Number(r.copies_total ?? 0),
      copies_available: Number(r.copies_available ?? 0),
    };
  });
  const meta = page.meta ?? {};
  return {
    titles,
    nextCursor: typeof meta.nextCursor === 'string' ? meta.nextCursor : null,
    total: typeof meta.total === 'number' ? meta.total : titles.length,
  };
}

export async function fetchCataloguePage(
  cursor: string | null,
): Promise<CataloguePage> {
  const params = new URLSearchParams({ limit: String(CATALOGUE_PAGE_SIZE) });
  if (cursor) params.set('cursor', cursor);
  const { data } = await backendApi.get(`/library/titles?${params}`);
  return decodeCataloguePage(data);
}

/**
 * Maps a failed read to a state the screen can name; denial is never "empty".
 *
 * Denied follows the shared library classification (library-request.ts): a
 * 401/403, or a release-gate code such as the `404 LIBRARY_NOT_RELEASED` the
 * backend answers while no library row is released (FR-005,
 * library-release-gate.guard.ts). That 404 is the catalogue's denied state,
 * never a generic load error with a retry that cannot succeed.
 */
export function classifyCatalogueError(
  error: unknown,
  online: boolean,
): CatalogueFailure {
  const failure = classifyLibraryError(error, online);
  const status = (error as { response?: { status?: number } } | null)?.response?.status;
  if (failure.kind === 'denied' || status === 401 || status === 403) {
    return { kind: 'denied', requestId: failure.requestId };
  }
  if (failure.kind === 'offline') return { kind: 'offline', requestId: null };
  return { kind: 'error', requestId: failure.requestId };
}
