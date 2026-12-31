/**
 * Tertiary staff API (feature 88, US-88.8 / US-88.9).
 *
 * Staff offering publication, lecturer assignment and workload, section
 * placement, programme/course draft versions and catalogue closure
 * publication. Every call goes through the NestJS backend (`backendApi`);
 * nothing here touches Supabase. Every mutation carries a body `intent_id`
 * and the same value as the `Idempotency-Key` header, so a retry after a lost
 * response replays the original result instead of acting twice.
 *
 * The legacy tenant-wide `/university/course-offerings` and programme routes
 * stay disabled by the spec and are not used here.
 */
import axios from 'axios';
import { backendApi } from './backendApi';

// ---------------------------------------------------------------- types

export interface OfferingCapacityInput {
  physical: number;
  instructional: number;
  safety: number;
  approved_override?: number;
}

export interface PublishOfferingInput {
  organization_id: string;
  offering_id: string;
  catalogue_publication_version: number;
  programme_key: string;
  programme_version: number;
  period_key: string;
  period_version: number;
  delivery_provider: string;
  category: string;
  capacity: OfferingCapacityInput;
  lecturer_ids: string[];
  slot_starts_at?: string;
  slot_ends_at?: string;
}

export interface OfferingPublicationResult {
  status: 'published' | 'replayed';
  offering_id: string;
  organization_id: string;
  effective_capacity: number;
  lecturer_count: number;
}

export interface AssignLecturerInput {
  organization_id: string;
  staff_id: string;
  offering_id: string;
  override_rule_version?: number;
}

export interface EndLecturerAssignmentInput {
  organization_id: string;
  assignment_id: string;
}

export interface LecturerAssignmentResult {
  status: 'assigned' | 'replayed' | 'ended' | 'already_ended';
  assignment_id: string;
  staff_id: string;
  offering_id: string;
  rule_version: number;
}

export interface LecturerWorkloadProjection {
  organization_id: string;
  staff_id: string;
  rule_version: number;
  source_rule_versions: number[];
  course_count: number;
  teaching_credit_hundredths: number;
  contact_hundredths: number;
  assignments: Array<{
    assignment_id: string;
    offering_id: string;
    credit_hundredths: number;
    contact_hundredths: number;
    rule_version: number;
  }>;
}

export interface AllocateSectionInput {
  organization_id: string;
  offering_id: string;
  student_id: string;
  section_id: string;
  policy_version: number;
}

export interface SectionAllocationResult {
  status: 'allocated' | 'replayed';
  allocation_id: string;
  offering_id: string;
  student_id: string;
  section_id: string;
  policy_version: number;
}

export interface ProgrammeDraftVersionInput {
  organization_id: string;
  /** STRUCT-PROG-004: the school's published academic-programmes record. */
  academic_program_id: string;
  programme_key: string;
  base_version: number;
  components?: string[];
  rule_provenance?: string[];
  effective_from: string;
  effective_to?: string;
}

export interface CourseDraftVersionInput {
  organization_id: string;
  course_key: string;
  base_version: number;
  prerequisites?: string[];
  corequisites?: string[];
  equivalencies?: string[];
  load_units: Record<string, number>;
}

export interface DraftVersionResult {
  status: 'applied' | 'replayed';
  organization_id: string;
  version: number;
  programme_key?: string;
  course_key?: string;
}

export type CatalogueItemKind = 'course' | 'programme';

export interface CatalogueManifestItem {
  kind: CatalogueItemKind;
  id: string;
  reviewed: boolean;
  depends_on: string[];
}

export interface PublishCatalogueInput {
  organization_id: string;
  items: CatalogueManifestItem[];
}

export interface CataloguePublicationResult {
  status: 'published' | 'replayed';
  organization_id: string;
  publication_version: number;
  item_count: number;
}

// ---------------------------------------------------------------- errors

export type StaffErrorKind =
  | 'denied'
  | 'conflict'
  | 'invalid'
  | 'rate_limited'
  | 'disabled'
  | 'network'
  | 'unknown';

/** A typed, display-safe failure: the code, never a raw server payload. */
export interface StaffApiError {
  kind: StaffErrorKind;
  code: string;
  status: number | null;
  message: string;
  correlationId: string | null;
  retryAfterSeconds: number | null;
}

const DISABLED_CODES = new Set([
  'RELEASE_AUTHORITY_UNAVAILABLE',
  'RELEASE.OPERATION.DISABLED',
  'RELEASE.AUTHORITY.UNAVAILABLE',
]);

function kindFor(status: number | null, code: string): StaffErrorKind {
  // Clients discriminate by code first (features/README.md item 4).
  if (DISABLED_CODES.has(code)) return 'disabled';
  if (status === null) return 'network';
  if (status === 401 || status === 403 || status === 404) return 'denied';
  if (status === 409) return 'conflict';
  if (status === 400 || status === 422) return 'invalid';
  if (status === 429) return 'rate_limited';
  return 'unknown';
}

/** Normalises any thrown value into a StaffApiError. */
export function toStaffApiError(error: unknown): StaffApiError {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status ?? null;
    const body = error.response?.data as
      | { error?: { code?: unknown; message?: unknown }; code?: unknown; message?: unknown }
      | undefined;
    const rawCode = body?.error?.code ?? body?.code;
    const rawMessage = body?.error?.message ?? body?.message;
    const code = typeof rawCode === 'string' ? rawCode : status ? `HTTP_${status}` : 'NETWORK_ERROR';
    const headers = (error.response?.headers ?? {}) as Record<string, unknown>;
    const requestId = headers['x-request-id'] ?? headers['x-correlation-id'];
    const retryAfter = Number(headers['retry-after']);
    return {
      kind: kindFor(status, code),
      code,
      status,
      message: typeof rawMessage === 'string' ? rawMessage : '',
      correlationId: typeof requestId === 'string' ? requestId : null,
      retryAfterSeconds: Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null,
    };
  }
  return {
    kind: 'unknown',
    code: 'UNKNOWN_ERROR',
    status: null,
    message: '',
    correlationId: null,
    retryAfterSeconds: null,
  };
}

// ---------------------------------------------------------------- calls

function intentHeaders(intentId: string) {
  return { headers: { 'Idempotency-Key': intentId } };
}

async function postIntent<T>(path: string, intentId: string, body: object): Promise<T> {
  const { data } = await backendApi.post<T>(
    path,
    { ...body, intent_id: intentId },
    intentHeaders(intentId),
  );
  return data;
}

/** FR-016: publish one offering from exact catalogue/programme/period versions. */
export function publishOffering(input: PublishOfferingInput, intentId: string) {
  return postIntent<OfferingPublicationResult>('/tertiary/offering-publications', intentId, input);
}

/** FR-017: assign a lecturer within the effective workload rule. */
export function assignLecturer(input: AssignLecturerInput, intentId: string) {
  return postIntent<LecturerAssignmentResult>(
    '/tertiary/lecturer-workload/assignments',
    intentId,
    input,
  );
}

/** FR-017: end an assignment; historical workload is kept. */
export function endLecturerAssignment(input: EndLecturerAssignmentInput, intentId: string) {
  return postIntent<LecturerAssignmentResult>(
    '/tertiary/lecturer-workload/assignments/end',
    intentId,
    input,
  );
}

/** FR-017: current workload projection of one lecturer in one school. */
export async function fetchLecturerWorkload(
  organizationId: string,
  staffId: string,
): Promise<LecturerWorkloadProjection> {
  const { data } = await backendApi.get<LecturerWorkloadProjection>('/tertiary/lecturer-workload', {
    params: { organization_id: organizationId, staff_id: staffId },
  });
  return data;
}

/** FR-018: place one learner in one section under the placement policy. */
export function allocateSection(input: AllocateSectionInput, intentId: string) {
  return postIntent<SectionAllocationResult>('/tertiary/section-allocations', intentId, input);
}

/** FR-019: create or supersede one programme draft version. */
export function createProgrammeDraftVersion(input: ProgrammeDraftVersionInput, intentId: string) {
  return postIntent<DraftVersionResult>('/tertiary/programme-drafts/versions', intentId, input);
}

/** FR-020: create or supersede one course draft version. */
export function createCourseDraftVersion(input: CourseDraftVersionInput, intentId: string) {
  return postIntent<DraftVersionResult>('/tertiary/course-drafts/versions', intentId, input);
}

/** FR-021: publish one reviewed, dependency-closed catalogue manifest. */
export function publishCatalogueClosure(input: PublishCatalogueInput, intentId: string) {
  return postIntent<CataloguePublicationResult>(
    '/tertiary/catalogue-publications',
    intentId,
    input,
  );
}
