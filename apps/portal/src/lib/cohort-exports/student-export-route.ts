import { cohortExportsBuildEnabled, COHORT_EXPORTS_FLAG_KEY } from './flag';
import { openCohortExportRequest } from './request-intent-store';

/**
 * FR-008 (BP-EXPORT-GENERATE-001) portal half: a client-side export of loaded rows MUST
 * NOT be issued once server exports exist. While the cohort-export flag is ON, the
 * student export entry points open the server-job request dialog instead of building a
 * file in the browser. While it is OFF this returns false without any request (the
 * flag module is not even loaded), so the legacy behaviour is unchanged.
 */

/** The filenames the student entry points pass to useExport().exportToCSV. */
export const STUDENT_EXPORT_FILENAMES: ReadonlySet<string> = new Set(['students']);

export async function cohortExportsActive(): Promise<boolean> {
  if (!cohortExportsBuildEnabled()) return false;
  const { featureFlags } = await import('@/lib/featureFlags');
  return featureFlags.isEnabled(COHORT_EXPORTS_FLAG_KEY);
}

/** Returns true when the request was routed to the server job (dialog opened). */
export async function routeStudentExportToServerJob(): Promise<boolean> {
  if (!(await cohortExportsActive())) return false;
  openCohortExportRequest({ source: 'Students', filters: {} });
  return true;
}
