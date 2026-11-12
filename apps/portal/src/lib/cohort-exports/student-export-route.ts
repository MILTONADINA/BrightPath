import {
  STUDENTS_EXPORT_SOURCE,
  routeClientExportToServerJob,
} from './client-export-gate';

/**
 * FR-008 (BP-EXPORT-GENERATE-001) portal half: a client-side export of loaded rows MUST
 * NOT be issued once server exports exist. While the cohort-export flag is ON, the
 * student export entry points open the server-job request dialog instead of building a
 * file in the browser. While it is OFF this returns false without any request (the
 * flag module is not even loaded), so the legacy behaviour is unchanged.
 *
 * Generalized onto client-export-gate.ts; this module keeps the original names.
 */

export {
  STUDENT_EXPORT_FILENAMES,
  cohortExportsActive,
} from './client-export-gate';

/** Returns true when the request was routed to the server job (dialog opened). */
export async function routeStudentExportToServerJob(): Promise<boolean> {
  return routeClientExportToServerJob(STUDENTS_EXPORT_SOURCE);
}
