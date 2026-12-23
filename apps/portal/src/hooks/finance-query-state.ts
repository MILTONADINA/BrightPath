import { useCallback, useState } from 'react';
import { browserStore } from '@/lib/auth/durable-auth-storage';
import type {
  FetchNextPageOptions,
  InfiniteData,
  QueryClient,
  QueryKey,
  RefetchOptions,
} from '@tanstack/react-query';
import type { Profile, UserRole } from '@/contexts/auth-types';

interface FinanceAuthorityInput {
  profile?: Profile | null;
  roles?: readonly UserRole[];
  user?: { id?: string | null } | null;
}

export interface FinanceQueryAuthority {
  impersonationSessionId: string | null;
  organizationId: string | null;
  profileId: string | null;
  profileStatus: string | null;
  roles: string[];
  tenantId: string | null;
  userId: string | null;
}

function impersonationSessionId(): string | null {
  try {
    return browserStore.getItem('supportSessionId');
  } catch {
    return null;
  }
}

/**
 * Hash the authority fields the portal can observe. Server-only role-row scope
 * is protected separately by unconditional eviction on every auth refresh.
 */
export function financeQueryAuthority({
  profile,
  roles,
  user,
}: FinanceAuthorityInput): FinanceQueryAuthority {
  return {
    impersonationSessionId: impersonationSessionId(),
    organizationId: profile?.organization_id ?? profile?.school_id ?? null,
    profileId: profile?.id ?? null,
    profileStatus: profile?.status ?? null,
    roles: (roles ?? []).map(({ role }) => role).sort(),
    tenantId: profile?.tenant_id ?? null,
    userId: user?.id ?? profile?.id ?? null,
  };
}

function responseStatus(error: unknown): number | null {
  if (typeof error !== 'object' || error === null) return null;
  const response = (error as { response?: { status?: unknown } }).response;
  return typeof response?.status === 'number' ? response.status : null;
}

export interface InfiniteFinanceFailure {
  continuationError: unknown | null;
  snapshotConflict: boolean;
  suppressQueryError: boolean;
}

/** Separate retryable page loss from whole-query and generation failures. */
export function classifyInfiniteFinanceFailure(input: {
  error: unknown;
  generationBound?: boolean;
  hasPages: boolean;
  isFetchNextPageError: boolean;
}): InfiniteFinanceFailure {
  const isContinuation = input.hasPages && input.isFetchNextPageError;
  const snapshotConflict =
    isContinuation && input.generationBound === true && responseStatus(input.error) === 409;
  return {
    continuationError: isContinuation && !snapshotConflict ? input.error : null,
    snapshotConflict,
    suppressQueryError: isContinuation,
  };
}

interface AuthoritativeFinancePage {
  data: readonly unknown[];
  meta: {
    generation?: string;
    hasMore: boolean;
    nextCursor: string | null;
    total?: number;
  };
}

export class FinanceSnapshotConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'FinanceSnapshotConflictError';
  }
}

/** Refuse false EOF and mixed totals/generations before pages become one list. */
export function assertAuthoritativeFinancePages(
  pages: readonly AuthoritativeFinancePage[],
  options: { generationBound?: boolean; cursorOnly?: boolean } = {}
): void {
  const first = pages[0];
  if (!first) throw new Error('Finance pagination returned no first page');
  const lastPage = pages[pages.length - 1]!;
  const total = first.meta.total;
  if (total === undefined && !options.cursorOnly) {
    throw new Error('Finance pagination omitted the authoritative total');
  }
  const generation = first.meta.generation;
  const snapshotChanged = pages.some(
    (page) =>
      page.meta.total !== total ||
      (options.generationBound === true && page.meta.generation !== generation)
  );
  if (snapshotChanged) {
    throw new FinanceSnapshotConflictError('Finance pagination metadata changed between pages');
  }
  const rowIds = new Set<string>();
  for (const page of pages) {
    if (page.meta.hasMore && page.data.length === 0) {
      throw new FinanceSnapshotConflictError(
        'Finance pagination continuation did not contribute any rows'
      );
    }
    for (const row of page.data) {
      const id =
        typeof row === 'object' && row !== null && 'id' in row
          ? (row as { id?: unknown }).id
          : null;
      if (typeof id !== 'string' || rowIds.has(id)) {
        throw new FinanceSnapshotConflictError(
          'Finance pagination repeated or omitted a row identity'
        );
      }
      rowIds.add(id);
    }
  }
  const loaded = pages.reduce((sum, page) => sum + page.data.length, 0);
  if (lastPage.meta.hasMore) {
    if ((total !== undefined && loaded >= total) || !lastPage.meta.nextCursor) {
      throw new Error('Finance pagination claimed an impossible continuation');
    }
    return;
  }
  if ((total !== undefined && loaded !== total) || lastPage.meta.nextCursor !== null) {
    throw new Error('Finance pagination ended before the authoritative total');
  }
}

export function financeNextPageParam(page: AuthoritativeFinancePage): string | undefined {
  return page.meta.hasMore ? (page.meta.nextCursor ?? undefined) : undefined;
}

interface FinanceInfiniteQuery<TPage extends AuthoritativeFinancePage> {
  data?: InfiniteData<TPage>;
  fetchNextPage: (options?: FetchNextPageOptions) => Promise<{
    data?: InfiniteData<TPage>;
    isFetchNextPageError: boolean;
  }>;
  refetch: (options?: RefetchOptions) => Promise<{ isError: boolean }>;
}

/**
 * Validate a newly assembled page set, then roll a malformed terminal page
 * back out of the cache while retaining its last authoritative prefix.
 */
export function useAuthoritativeFinanceContinuation<TPage extends AuthoritativeFinancePage>(
  query: FinanceInfiniteQuery<TPage>,
  queryClient: QueryClient,
  queryKey: QueryKey,
  options: { generationBound?: boolean; cursorOnly?: boolean } = {}
) {
  const keyHash = JSON.stringify(queryKey);
  const generationBound = options.generationBound;
  const cursorOnly = options.cursorOnly;
  const [contractFailure, setContractFailure] = useState<{
    error: Error;
    keyHash: string;
  } | null>(null);

  const fetchNextPage = useCallback(
    async (fetchOptions?: FetchNextPageOptions) => {
      const previous = query.data;
      const result = await query.fetchNextPage(fetchOptions);
      if (result.isFetchNextPageError || !result.data) return result;
      try {
        assertAuthoritativeFinancePages(result.data.pages, { generationBound, cursorOnly });
        setContractFailure(null);
      } catch (error) {
        queryClient.setQueryData(queryKey, previous);
        setContractFailure({
          error: error instanceof Error ? error : new Error(String(error)),
          keyHash,
        });
      }
      return result;
    },
    [cursorOnly, generationBound, keyHash, query, queryClient, queryKey]
  );

  const refetch = useCallback(
    async (refetchOptions?: RefetchOptions) => {
      const result = await query.refetch(refetchOptions);
      if (!result.isError) setContractFailure(null);
      return result;
    },
    [query]
  );

  const restartFromFirstPage = useCallback(async () => {
    setContractFailure(null);
    await queryClient.resetQueries({ queryKey, exact: true });
  }, [queryClient, queryKey]);

  const contractError = contractFailure?.keyHash === keyHash ? contractFailure.error : null;
  return {
    contractError,
    fetchNextPage,
    refetch,
    restartFromFirstPage,
    snapshotConflict: contractError instanceof FinanceSnapshotConflictError,
  };
}
