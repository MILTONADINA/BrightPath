import type { CohortExportJob } from '@/lib/cohort-exports/types';

export function partialExportCopy(job: Pick<CohortExportJob, 'truncation_evidence'>): string {
  const cap = job.truncation_evidence?.row_cap;
  return cap
    ? `This export is partly ready because it reached the limit of ${cap.toLocaleString()} rows.`
    : 'This export is partly ready because it reached its row limit.';
}
