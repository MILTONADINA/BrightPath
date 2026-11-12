/**
 * Feature 74 operator diagnostics settings — NestJS /analytics/diagnostics
 * routes only. Platform-operator surface; there is no school-facing control.
 *
 * - POST /analytics/diagnostics/admission  read-only admission verdict for an environment
 */
import { backendApi } from './backend-api-client';

export interface DiagnosticsAdmission {
  environment: string;
  provider: string;
  enabled: boolean;
  kill_switch: boolean;
  sampling: number;
  region: string | null;
  retention_days: number | null;
  field_allowlist: string[];
  admitted: boolean;
  missing: string[];
  blockers: string[];
}

/** Evaluates the stored profile; it never enables or approves transmission. */
export async function evaluateDiagnosticsAdmission(environment: string): Promise<DiagnosticsAdmission> {
  const { data } = await backendApi.post<DiagnosticsAdmission>('/analytics/diagnostics/admission', { environment });
  return data;
}
