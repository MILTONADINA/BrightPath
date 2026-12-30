/**
 * Feature 84 graduation lane: wire types and calls for the staff read
 * projections and the public-minimum certificate verification. Every call
 * goes through the NestJS backend (backendApi); nothing here reads Supabase.
 * Award, clearance, ceremony, registration, certificate and invitation are
 * separate projections with separate routes: there is no merged status.
 */
import { backendApi } from "@/lib/api/backend-api-client";

export interface GraduationPage<T> {
  data: T[];
  next_cursor: string | null;
  history_truncated?: boolean;
}

export interface GraduationAward {
  id: string;
  learner_ref: string;
  award_ref: string;
  audience: string;
  version_no: number;
  awarded_on: string;
  awarded_at: string;
  supersedes_id: string | null;
  superseded_by_id: string | null;
  classification: {
    id: string;
    policy_version_id: string;
    scale_version: string;
    rounding_version: string;
    repeat_treatment: string;
    final_score: string;
    class_code: string;
  } | null;
}

export interface GraduationClearance {
  id: string;
  learner_ref: string;
  kind: string;
  status: string;
  version_no: number;
  supersedes_id: string | null;
  superseded_by_id: string | null;
  recorded_at: string;
  restriction: {
    policy_version_id: string | null;
    restriction_scope: string | null;
    notice_ref: string | null;
    appeal_until: string | null;
  } | null;
}

export interface GraduationCeremony {
  id: string;
  ceremony_key: string;
  version_no: number;
  title: string;
  audience: string;
  capacity: number;
  reserved_count: number;
  interval_start: string;
  interval_end: string;
  status: string;
}

export interface GraduationAttendanceVersion {
  id: string;
  version_no: number;
  status: string;
  correction_reason: string | null;
  supersedes_id: string | null;
  created_at: string;
}

export interface GraduationRegistration {
  id: string;
  ceremony_id: string;
  award_id: string;
  state: string;
  created_at: string;
  events: { id: string; event: string; reason: string | null; created_at: string }[];
  attendance: GraduationAttendanceVersion[];
}

export interface GraduationCertificate {
  id: string;
  award_id: string;
  award_version_no: number;
  content_sha256: string;
  issuer_ref: string;
  status: string;
  issued_at: string;
  supersedes_id: string | null;
  superseded_by_id: string | null;
  revoked_at: string | null;
  revocation_reason: string | null;
}

export interface GraduationInvitation {
  id: string;
  award_id: string;
  purpose: string;
  recipient_kind: string;
  channel: string;
  state: string;
  expires_at: string;
  state_changed_at: string;
}

export type CertificateVerificationResult =
  | "valid"
  | "superseded"
  | "revoked"
  | "issuer_revoked"
  | "invalid"
  | "unavailable"
  | "not_found";

export interface CertificateVerification {
  result: CertificateVerificationResult;
  issuer_ref: string | null;
  award_date: string | null;
  award_version: number | null;
}

/** Each staff projection has its own backend route. */
export const GRADUATION_PATHS = {
  awards: "/tertiary/graduation/awards",
  clearances: "/tertiary/graduation/clearances",
  ceremonies: "/tertiary/graduation/ceremonies",
  certificates: "/tertiary/graduation/certificates",
  invitations: "/tertiary/graduation/alumni-invitations",
} as const;

export const GRADUATION_PAGE_SIZE = 25;

export async function fetchGraduationPage<T>(
  path: string,
  organizationId: string,
  after: string | null,
  filters: Record<string, string | undefined> = {},
): Promise<GraduationPage<T>> {
  const params: Record<string, string | number> = {
    organization_id: organizationId,
    limit: GRADUATION_PAGE_SIZE,
  };
  if (after) params.after = after;
  for (const [key, value] of Object.entries(filters)) {
    if (value) params[key] = value;
  }
  const { data } = await backendApi.get<GraduationPage<T>>(path, { params });
  return data;
}

export function registrationsPath(ceremonyId: string): string {
  return `/tertiary/graduation/ceremonies/${encodeURIComponent(ceremonyId)}/registrations`;
}

const NOT_FOUND: CertificateVerification = {
  result: "not_found",
  issuer_ref: null,
  award_date: null,
  award_version: null,
};

/**
 * Public-minimum verification: the only call the public page makes. A link
 * that lacks its issuing tenant or school answers the same "not found" body
 * as an unknown hash, without a request.
 */
export async function verifyCertificate(
  hash: string,
  tenantId: string | null,
  organizationId: string | null,
): Promise<CertificateVerification> {
  if (!tenantId || !organizationId || !/^[0-9a-f]{64}$/.test(hash)) {
    return NOT_FOUND;
  }
  const { data } = await backendApi.get<CertificateVerification>(
    `/tertiary/certificates/${encodeURIComponent(hash)}/verification`,
    { params: { tenant_id: tenantId, organization_id: organizationId } },
  );
  return data;
}

/** Discriminate by envelope code, never by HTTP status alone. */
export function graduationErrorCode(error: unknown): string | null {
  const data = (error as { response?: { data?: { error?: { code?: unknown } } } })
    ?.response?.data;
  const code = data?.error?.code;
  return typeof code === "string" ? code : null;
}

/** A forbidden grant or an out-of-scope school renders the denied state. */
export function isGraduationDenied(error: unknown): boolean {
  const code = graduationErrorCode(error);
  // OPERATION.NOT_PERMITTED: the registered RolesGuard role refusal.
  return (
    code === "FORBIDDEN" ||
    code === "OPERATION.NOT_PERMITTED" ||
    code === "TERTIARY.RESOURCE.NOT_FOUND"
  );
}
