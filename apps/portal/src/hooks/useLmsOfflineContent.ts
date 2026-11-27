/**
 * Feature 69 content hooks: offline quiz package (FR-002), media
 * representations (FR-004), printable output (FR-008) and LMS capability
 * claims (FR-009).
 *
 * No generated `@brightpath/shared/api` operation exists for these routes yet
 * (backend/openapi.json has not been regenerated for feature 69), so these
 * are thin typed calls through the same authenticated `backendApi` client the
 * other LMS hooks use. Replace them with the generated operations once the
 * pinned generation scripts project them. Every call goes to NestJS only.
 *
 * Retries are off: a failed read on a metered connection is not re-spent
 * automatically, and a refused or disabled operation is not hammered.
 */
import { useMutation, useQuery } from '@tanstack/react-query';
import { backendApi } from '@/lib/api/backendApi';

/** Mirrors LmsOfflineRepresentationDto (backend/src/lms/dto). */
export interface LmsOfflineRepresentation {
  id: string;
  codec: string;
  container: string;
  byte_size: number;
  measured_compatible: boolean;
}

/** Mirrors LmsOfflineRepresentationsDto. */
export interface LmsOfflineRepresentations {
  items: LmsOfflineRepresentation[];
  chosen_id: string | null;
  download_offered: boolean;
  text_alternative_ref: string | null;
}

/** Mirrors LmsOfflinePrintReceiptDto. Private data is excluded by default. */
export interface LmsOfflinePrintReceipt {
  material_id: string;
  print_policy_ref: string;
  includes_private_data: boolean;
  format: 'accessible_text';
  text_alternative_ref: string | null;
}

/** Mirrors LmsOfflineClaimDto. */
export interface LmsOfflineClaim {
  operation: string;
  verified: boolean;
  enabled: boolean;
  production_ready: false;
  blockers: string[];
}

/** Mirrors LmsOfflineClaimsDto. */
export interface LmsOfflineClaims {
  profile_id: string;
  claims: LmsOfflineClaim[];
  journeys: { journey: string; verified: boolean; failures: string[] }[];
}

export const LMS_PRINT_OPERATION = 'lms.material.print';

export const lmsOfflineKeys = {
  representations: (materialId: string, orgId: string, decoders: string) =>
    ['lms-offline', 'representations', materialId, orgId, decoders] as const,
  claims: (orgId: string) => ['lms-offline', 'claims', orgId] as const,
};

export function useLmsMaterialRepresentations(
  materialId: string | null,
  organizationId: string | null,
  decoders: readonly string[],
) {
  const decoderParam = decoders.join(',');
  return useQuery({
    queryKey: lmsOfflineKeys.representations(
      materialId ?? '',
      organizationId ?? '',
      decoderParam,
    ),
    queryFn: async (): Promise<LmsOfflineRepresentations> => {
      const { data } = await backendApi.get<LmsOfflineRepresentations>(
        `/lms/materials/${encodeURIComponent(materialId ?? '')}/representations`,
        {
          params: {
            organization_id: organizationId,
            ...(decoderParam ? { decoders: decoderParam } : {}),
          },
        },
      );
      return data;
    },
    enabled: !!materialId && !!organizationId,
    retry: false,
  });
}

/**
 * LMS capability claims for the caller's school. The print action reads its
 * `lms.material.print` claim; a missing, refused or failed read means absent.
 */
export function useLmsOfflineClaims(organizationId: string | null) {
  return useQuery({
    queryKey: lmsOfflineKeys.claims(organizationId ?? ''),
    queryFn: async (): Promise<LmsOfflineClaims> => {
      const { data } = await backendApi.get<LmsOfflineClaims>(
        '/release/lms-claims',
        { params: { organization_id: organizationId } },
      );
      return data;
    },
    enabled: !!organizationId,
    retry: false,
    staleTime: 60_000,
  });
}

/** True only when the backend reports the print operation enabled. */
export function isPrintAuthorized(claims: LmsOfflineClaims | undefined): boolean {
  if (!claims || !Array.isArray(claims.claims)) return false;
  return claims.claims.some(
    (c) => c.operation === LMS_PRINT_OPERATION && c.enabled === true,
  );
}

export interface LmsPrintRequest {
  materialId: string;
  organizationId: string;
  /** One intent per user action; reused on retry of the same action. */
  intentId: string;
}

export function useLmsPrintMaterial() {
  return useMutation({
    mutationFn: async (req: LmsPrintRequest): Promise<LmsOfflinePrintReceipt> => {
      const { data } = await backendApi.post<LmsOfflinePrintReceipt>(
        `/lms/materials/${encodeURIComponent(req.materialId)}/print`,
        {
          intent_id: req.intentId,
          organization_id: req.organizationId,
          // The portal never asks for private data in printed output (FR-008).
          include_private_data: false,
        },
        { headers: { 'Idempotency-Key': req.intentId } },
      );
      return data;
    },
    retry: false,
  });
}

export interface LmsQuizPackageRequest {
  quizId: string;
  organizationId: string;
  /** The server-registered opaque device id; never generated or stored here. */
  deviceId: string;
}

/**
 * Requests the offline quiz package on an explicit learner action. In every
 * profile without the proof receipts the server answers 409
 * LMS_OFFLINE.QUIZ.UNAVAILABLE with its connected recovery path. The portal
 * stores no returned package (release 1 is online-only).
 */
export function useLmsQuizOfflinePackage() {
  return useMutation({
    mutationFn: async (req: LmsQuizPackageRequest): Promise<void> => {
      await backendApi.get<Record<string, unknown>>(
        `/lms/quizzes/${encodeURIComponent(req.quizId)}/offline-package`,
        { params: { organization_id: req.organizationId, device_id: req.deviceId } },
      );
      // Release 1 keeps nothing on the device; the body is discarded.
    },
    retry: false,
  });
}
