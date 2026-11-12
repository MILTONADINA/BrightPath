import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { featureFlags } from '@/lib/featureFlags';
import {
  cancelCohortExport,
  getCohortExport,
  listCohortExports,
  requestCohortExport,
  revokeCohortExport,
} from '@/lib/cohort-exports/api';
import { downloadCohortExport } from '@/lib/cohort-exports/download';
import { classifyCohortExportError } from '@/lib/cohort-exports/errors';
import {
  COHORT_EXPORTS_FLAG_KEY,
  cohortExportsBuildEnabled,
} from '@/lib/cohort-exports/flag';
import { useCohortExportIntentKey } from '@/lib/cohort-exports/intent-key';
import { isCohortExportPreparing } from '@/lib/cohort-exports/state-labels';
import type {
  CohortExportJob,
  CohortExportRequestBody,
} from '@/lib/cohort-exports/types';

/**
 * BPB-API-COHORT-EXPORT react-query hooks (feature 52). Every hook is inert while the
 * cohort-export flag is off: no query runs and no mutation is reachable from the UI.
 * Retrieval grants never enter the query or mutation cache (downloadCohortExport keeps
 * them in locals and resolves with nothing).
 */

const ROOT = ['cohort-exports'] as const;
export const cohortExportKeys = {
  all: ROOT,
  list: (cursor: string | undefined, limit: number | undefined) =>
    [...ROOT, 'list', cursor ?? null, limit ?? null] as const,
  detail: (id: string) => [...ROOT, 'detail', id] as const,
};

/** True only when the build gate is open AND the flag resolves true. */
export function useCohortExportsEnabled(): { enabled: boolean; isLoading: boolean } {
  const build = cohortExportsBuildEnabled();
  const flag = useQuery({
    queryKey: ['feature-flag', COHORT_EXPORTS_FLAG_KEY],
    queryFn: () => featureFlags.isEnabled(COHORT_EXPORTS_FLAG_KEY),
    enabled: build,
    staleTime: 60_000,
  });
  return {
    enabled: build && flag.data === true,
    isLoading: build && flag.isLoading,
  };
}

function retryTransient(failureCount: number, error: unknown): boolean {
  const kind = classifyCohortExportError(error).kind;
  return kind === 'unknown' && failureCount < 2;
}

export function useCohortExportList(cursor?: string, limit?: number) {
  const { enabled } = useCohortExportsEnabled();
  return useQuery({
    queryKey: cohortExportKeys.list(cursor, limit),
    queryFn: () => listCohortExports({ cursor, limit }),
    enabled,
    staleTime: 15_000,
    retry: retryTransient,
  });
}

/** Compact polling with backoff while preparing; stops once the state settles. */
export function cohortExportPollInterval(
  job: CohortExportJob | undefined,
  updates: number,
): number | false {
  if (!job || !isCohortExportPreparing(job.state)) return false;
  return Math.min(60_000, 3_000 * 2 ** Math.min(updates, 5));
}

export function useCohortExportStatus(id: string | undefined) {
  const { enabled } = useCohortExportsEnabled();
  return useQuery({
    queryKey: cohortExportKeys.detail(id ?? ''),
    queryFn: () => getCohortExport(id as string),
    enabled: enabled && Boolean(id),
    retry: retryTransient,
    refetchInterval: (query) =>
      cohortExportPollInterval(query.state.data, query.state.dataUpdateCount),
    refetchIntervalInBackground: false,
  });
}

function useSettleJob() {
  const qc = useQueryClient();
  return (job: CohortExportJob) => {
    qc.setQueryData(cohortExportKeys.detail(job.id), job);
    void qc.invalidateQueries({ queryKey: [...ROOT, 'list'] });
  };
}

/** The caller supplies the intent id (one per user intent, reused on retry). */
export function useRequestCohortExport() {
  const settle = useSettleJob();
  return useMutation({
    mutationFn: (body: CohortExportRequestBody) => requestCohortExport(body),
    onSuccess: settle,
    gcTime: 0,
  });
}

export function useCancelCohortExport(id: string) {
  const settle = useSettleJob();
  const intents = useCohortExportIntentKey();
  const scope = `cancel:${id}`;
  return useMutation({
    mutationFn: () => cancelCohortExport(id, intents.get(scope)),
    onSuccess: (job) => {
      intents.reset(scope);
      settle(job);
    },
    gcTime: 0,
  });
}

export function useRevokeCohortExport(id: string) {
  const settle = useSettleJob();
  const intents = useCohortExportIntentKey();
  const scope = `revoke:${id}`;
  return useMutation({
    mutationFn: () => revokeCohortExport(id, intents.get(scope)),
    onSuccess: (job) => {
      intents.reset(scope);
      settle(job);
    },
    gcTime: 0,
  });
}

/**
 * Retrieve then save. The intent is reset only after a definite outcome (saved, or a
 * typed terminal denial); a transient failure keeps it so a retry replays the grant.
 */
export function useDownloadCohortExport(job: Pick<CohortExportJob, 'id' | 'purpose'>) {
  const qc = useQueryClient();
  const intents = useCohortExportIntentKey();
  const scope = `retrieve:${job.id}`;
  return useMutation({
    mutationFn: () => downloadCohortExport(job, intents.get(scope)),
    onSuccess: () => intents.reset(scope),
    onError: (error) => {
      const kind = classifyCohortExportError(error).kind;
      if (kind !== 'unknown' && kind !== 'offline' && kind !== 'receipt_unavailable') {
        intents.reset(scope);
        void qc.invalidateQueries({ queryKey: cohortExportKeys.detail(job.id) });
      }
    },
    gcTime: 0,
  });
}
