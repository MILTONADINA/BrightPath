import { toast } from 'sonner';
import { cohortExportsBuildEnabled, COHORT_EXPORTS_FLAG_KEY } from './flag';
import { openCohortExportRequest } from './request-intent-store';
import type { CohortExportPurpose } from './types';

/**
 * FR-008 / FR-010 (BP-EXPORT-GENERATE-001) portal choke point. A client-side export of
 * loaded rows, a client-built official document, or a loaded page saved as a register
 * MUST NOT be issued. Every browser export entry point calls
 * routeClientExportToServerJob(source) FIRST:
 *
 * - Flag OFF (build gate closed): returns false before any await, with no request
 *   and no dynamic import, so legacy behaviour is unchanged.
 * - Flag ON but the runtime flag lookup fails closed: returns false (legacy unchanged),
 *   exactly like the original student route.
 * - Flag ON and the source has a server purpose: opens the server-job request dialog
 *   and returns true, so no browser file is built.
 * - Flag ON and the source has NO server purpose (the backend registers no request
 *   purpose for it): refuses with a toast that a server export is required and returns
 *   true, so no browser file is built either. Deny by default: only sources that name a
 *   server request below are ever routed to the dialog.
 */

export interface ClientExportServerRequest {
  /** Optional preselected purpose; the user still confirms it in the dialog. */
  purpose?: CohortExportPurpose;
  /** Allow-listed backend filters; unknown keys are refused server-side. */
  filters?: Record<string, string>;
}

export interface ClientExportSource {
  /** Human label shown in the dialog title or the refusal toast. */
  label: string;
  /** The server request this source maps to; null = no server purpose exists. */
  server: ClientExportServerRequest | null;
  /** Optional refusal text (e.g. FR-010 register wording); defaults to the generic one. */
  refusal?: string;
}

export const CLIENT_EXPORT_SERVER_REQUIRED =
  'A server export is required for this data. Files are not built in the browser from loaded rows.';

/** The student roster: the only portal source with a registered request purpose. */
export const STUDENTS_EXPORT_SOURCE: ClientExportSource = {
  label: 'Students',
  server: { filters: {} },
};

/** FR-010: a loaded attendance page is never saved as if it were a complete register. */
export const ATTENDANCE_REGISTER_EXPORT_SOURCE: ClientExportSource = {
  label: 'Attendance register',
  server: null,
  refusal:
    'An attendance register needs a server export of one as-of cohort. A loaded page is not a complete register.',
};

/** FR-008/FR-009: an official report document is never generated in the browser. */
export function officialReportExportSource(label: string): ClientExportSource {
  return {
    label,
    server: null,
    refusal: `${label}: official documents are issued by the server only. ${CLIENT_EXPORT_SERVER_REQUIRED}`,
  };
}

/** The filenames the student entry points pass to useExport().exportToCSV. */
export const STUDENT_EXPORT_FILENAMES: ReadonlySet<string> = new Set(['students']);

/** Maps a legacy filename/sheet label to its source; unknown labels have no purpose. */
export function clientExportSourceFor(label: string): ClientExportSource {
  if (STUDENT_EXPORT_FILENAMES.has(label)) return STUDENTS_EXPORT_SOURCE;
  return { label, server: null };
}

export async function cohortExportsActive(): Promise<boolean> {
  if (!cohortExportsBuildEnabled()) return false;
  const { featureFlags } = await import('@/lib/featureFlags');
  return featureFlags.isEnabled(COHORT_EXPORTS_FLAG_KEY);
}

/**
 * Returns true when the browser MUST NOT build the file (dialog opened or refused);
 * false when the legacy browser export may proceed (flag off or failed closed).
 */
export async function routeClientExportToServerJob(
  source: ClientExportSource,
): Promise<boolean> {
  if (!cohortExportsBuildEnabled()) return false;
  if (!(await cohortExportsActive())) return false;
  if (source.server) {
    const { purpose, filters } = source.server;
    openCohortExportRequest({
      source: source.label,
      filters: { ...(filters ?? {}) },
      ...(purpose ? { purpose } : {}),
    });
    return true;
  }
  toast.error(source.refusal ?? CLIENT_EXPORT_SERVER_REQUIRED);
  return true;
}
