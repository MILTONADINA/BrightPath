/**
 * Feature 91 (FR-014, FR-015, FR-016, US-91.8): immutable competency-unit
 * versions and programme references.
 *
 * Every call goes through the NestJS backend (`backendApi`). Mutations carry a
 * client-generated `intent_id` that is ALSO sent as the `Idempotency-Key`
 * header; the caller keeps the same intent for a retry of the same payload so a
 * replay returns the one version instead of creating a second.
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/backend-api";

/** Explicit duration units accepted by the backend; there is no implied unit. */
export const TVET_UNIT_DURATION_UNITS = ["hours", "minutes", "days", "weeks"] as const;
export type TvetUnitDurationUnit = (typeof TVET_UNIT_DURATION_UNITS)[number];

export interface TvetUnitRequiredEvidence {
  component_key: string;
  evidence_forms: string[];
}

export interface TvetUnitDurationRequirement {
  component_key: string;
  required: number;
  unit: TvetUnitDurationUnit;
  source_rule_version_id: string;
}

export interface TvetUnitProvenance {
  source: string;
  reference: string;
}

/** One immutable competency-unit version as the backend returns it. */
export interface TvetCompetencyUnitVersion {
  id: string;
  organization_id: string;
  unit_key: string;
  version_no: number;
  state: "draft" | "published" | "superseded";
  learning_outcomes: string[];
  required_evidence: TvetUnitRequiredEvidence[];
  components: string[];
  hours: TvetUnitDurationRequirement[] | null;
  provenance: TvetUnitProvenance | null;
  rule_version_id: string;
  base_version: number | null;
  supersedes: string | null;
  created_at: string;
}

export interface TvetUnitVersionPage {
  data: TvetCompetencyUnitVersion[];
  page: number;
  limit: number;
  total: number;
}

/** Body of POST /tvet/competency-units/:unitKey/versions. */
export interface TvetCreateUnitVersionBody {
  organization_id: string;
  rule_version_id: string;
  intent_id: string;
  learning_outcomes: string[];
  components: string[];
  required_evidence: TvetUnitRequiredEvidence[];
  hours?: TvetUnitDurationRequirement[];
  provenance: TvetUnitProvenance;
  base_version: number | null;
}

/** Body of POST /tvet/programs/:programId/unit-references. */
export interface TvetCreateProgrammeReferenceBody {
  organization_id: string;
  unit_version_id: string;
  intent_id: string;
}

export interface TvetProgrammeUnitReference {
  id: string;
  program_id: string;
  unit_version_id: string;
  unit_key: string;
  created_at: string;
}

/** A fresh client intent. One intent identifies one payload, reused on retry. */
export function newTvetIntentId(): string {
  return crypto.randomUUID();
}

/**
 * Reads the registered domain code from the backend error envelope
 * (`{ error: { code } }`, or a flat `{ code }`). The axios `error.code`
 * (`ERR_BAD_REQUEST`, ...) is deliberately NOT used.
 */
export function tvetCompetencyErrorCode(error: unknown): string | undefined {
  if (typeof error !== "object" || error === null) return undefined;
  const data = (error as { response?: { data?: unknown } }).response?.data;
  if (typeof data !== "object" || data === null) return undefined;
  const nested = (data as { error?: unknown }).error;
  if (typeof nested === "object" && nested !== null) {
    const code = (nested as { code?: unknown }).code;
    if (typeof code === "string") return code;
  }
  const flat = (data as { code?: unknown }).code;
  return typeof flat === "string" ? flat : undefined;
}

export type TvetUnitVersionErrorKind =
  | "reload"
  | "provenance"
  | "wrong_school"
  | "incompatible"
  | "invalid_duration"
  | "denied"
  | "intent_reused"
  | "unavailable"
  | "not_found"
  | "invalid_fields"
  | "unknown";

/** Discriminates by registered code only, never by HTTP status. */
export function classifyTvetUnitVersionError(error: unknown): TvetUnitVersionErrorKind {
  switch (tvetCompetencyErrorCode(error)) {
    case "COMPETENCY.UNIT_VERSION_STALE_BASE":
    case "COMPETENCY.UNIT_VERSION_CONFLICT":
      return "reload";
    case "COMPETENCY.UNIT_PROVENANCE_MISSING":
      return "provenance";
    case "COMPETENCY.UNIT_WRONG_SCHOOL_REFERENCE":
      return "wrong_school";
    case "COMPETENCY.UNIT_INCOMPATIBLE":
    case "COMPETENCY.COMPONENT_NOT_IN_RULE":
      return "incompatible";
    case "COMPETENCY.RULE_INVALID":
      return "invalid_duration";
    case "COMPETENCY.CAPABILITY_NOT_GRANTED":
      return "denied";
    case "IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST":
      return "intent_reused";
    case "RELEASE_AUTHORITY_UNAVAILABLE":
    case "RELEASE.OPERATION.DISABLED":
    case "RELEASE.AUTHORITY.UNAVAILABLE":
      return "unavailable";
    case "NOT_FOUND":
      return "not_found";
    case "VALIDATION.FAILED":
      return "invalid_fields";
    default:
      return "unknown";
  }
}

/** Tolerates the unwrapped page and a legacy `{ data: page }` wrapper. */
function toVersionPage(raw: unknown, page: number, limit: number): TvetUnitVersionPage {
  if (Array.isArray(raw)) {
    return { data: raw as TvetCompetencyUnitVersion[], page, limit, total: raw.length };
  }
  const obj = (raw ?? {}) as Record<string, unknown>;
  if (Array.isArray(obj.data)) {
    return {
      data: obj.data as TvetCompetencyUnitVersion[],
      page: typeof obj.page === "number" ? obj.page : page,
      limit: typeof obj.limit === "number" ? obj.limit : limit,
      total: typeof obj.total === "number" ? obj.total : obj.data.length,
    };
  }
  if (obj.data && typeof obj.data === "object") return toVersionPage(obj.data, page, limit);
  return { data: [], page, limit, total: 0 };
}

export const tvetUnitVersionKeys = {
  all: ["tvet-competency-unit-versions"] as const,
  catalogue: (organizationId: string | null, page: number, limit: number) =>
    [...tvetUnitVersionKeys.all, "catalogue", organizationId, page, limit] as const,
  history: (organizationId: string | null, unitKey: string, page: number) =>
    [...tvetUnitVersionKeys.all, "history", organizationId, unitKey, page] as const,
};

/** GET /tvet/competency-unit-versions (paged, max 100; empty is valid). */
export function useTvetCompetencyUnitVersions(organizationId: string | null, page = 1, limit = 50) {
  const boundedLimit = Math.min(Math.max(limit, 1), 100);
  return useQuery({
    queryKey: tvetUnitVersionKeys.catalogue(organizationId, page, boundedLimit),
    enabled: !!organizationId,
    retry: false,
    queryFn: async () => {
      const params = new URLSearchParams({
        organization_id: organizationId ?? "",
        page: String(page),
        limit: String(boundedLimit),
      });
      const { data } = await backendApi.get(`/tvet/competency-unit-versions?${params}`);
      return toVersionPage(data, page, boundedLimit);
    },
  });
}

/** GET /tvet/competency-units/:unitKey/versions (read-only history). */
export function useTvetUnitVersionHistory(
  organizationId: string | null,
  unitKey: string | null,
  page = 1,
) {
  const limit = 25;
  return useQuery({
    queryKey: tvetUnitVersionKeys.history(organizationId, unitKey ?? "", page),
    enabled: !!organizationId && !!unitKey,
    retry: false,
    queryFn: async () => {
      const params = new URLSearchParams({
        organization_id: organizationId ?? "",
        page: String(page),
        limit: String(limit),
      });
      const { data } = await backendApi.get(
        `/tvet/competency-units/${encodeURIComponent(unitKey ?? "")}/versions?${params}`,
      );
      return toVersionPage(data, page, limit);
    },
  });
}

/** POST a new immutable version; the intent is the Idempotency-Key. */
export function useCreateTvetUnitVersion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { unitKey: string; body: TvetCreateUnitVersionBody }) => {
      const { data } = await backendApi.post(
        `/tvet/competency-units/${encodeURIComponent(input.unitKey)}/versions`,
        input.body,
        { headers: { "Idempotency-Key": input.body.intent_id } },
      );
      return ((data as { data?: unknown })?.data ?? data) as TvetCompetencyUnitVersion;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: tvetUnitVersionKeys.all });
    },
  });
}

/** POST a programme reference to one exact unit version. */
export function useCreateTvetProgrammeUnitReference() {
  return useMutation({
    mutationFn: async (input: { programId: string; body: TvetCreateProgrammeReferenceBody }) => {
      const { data } = await backendApi.post(
        `/tvet/programs/${encodeURIComponent(input.programId)}/unit-references`,
        input.body,
        { headers: { "Idempotency-Key": input.body.intent_id } },
      );
      return ((data as { data?: unknown })?.data ?? data) as TvetProgrammeUnitReference;
    },
  });
}
