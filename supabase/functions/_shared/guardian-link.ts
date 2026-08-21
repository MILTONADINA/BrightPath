// Canonical parent/guardian -> student linkage for the edge functions.
//
// THE BUG (F1152): three edge functions proved a parent's claim on a child with
//
//     .from("parent_student_links")
//       .eq("parent_id", callerUserId).eq("student_id", studentId)
//
// `parent_student_links` is a LEGACY baseline table. It is not in
// `backend/prisma/schema.prisma` at all, and nothing in the current product
// writes it: guardian linking goes through `POST /guardians/link` ->
// `guardians-links.service.ts`, which does
//
//     tx.student_guardians.create({ data: { …linkDto, tenant_id } })
//
// and the canonical `ParentChildGuard` reads the chain the backend actually
// writes: users.id -> guardians.user_id -> student_guardians.guardian_id ->
// student_guardians.student_id (backend/src/common/guards/parent-child.guard.ts
// :: isParentLinkedToStudent). So a parent linked today is invisible to the edge
// functions: they receive 403 on their child's report card and a FALSE 404 on
// their own payment receipt — the ownership branch is the only path a parent has.
//
// INV-CONTRACT-006: the linkage rule is now implemented ONCE here and shared, so
// the next surface that needs it cannot reintroduce a fourth spelling.
// INV-CONC-003: supabase-js resolves with `{ error }` and never throws, so a
// failed link read is returned as `{ ok: false }` and MUST NOT be collapsed into
// "not linked" — an outage would otherwise present as a permission denial.
//
// The legacy table is still consulted as a SECOND source, because rows written
// before the migration to `student_guardians` are real grants that would
// otherwise be revoked silently. It is never the only source.

export interface GuardianLinkClient {
  // deno-lint-ignore no-explicit-any
  from(table: string): any;
}

export type GuardianLinkOutcome =
  | { ok: true; linked: boolean }
  | { ok: false; error: unknown };

export interface GuardianLinkQuery {
  /** The caller's auth user id (== public.users.id == guardians.user_id). */
  userId: string;
  studentId: string;
  /** Mandatory: the service-role client bypasses RLS. */
  tenantId: string;
}

/** Bound on the guardian rows one auth user may own inside one tenant. */
const GUARDIAN_ROW_SCAN_LIMIT = 50;

/**
 * True when `userId` is a guardian of `studentId` inside `tenantId`, via the
 * canonical guardians -> student_guardians chain or the legacy link table.
 *
 * Every read is error-checked; the first failure short-circuits with
 * `{ ok: false, error }` so the caller can answer 503 instead of 403/404.
 */
export async function isGuardianLinkedToStudent(
  client: GuardianLinkClient,
  query: GuardianLinkQuery,
): Promise<GuardianLinkOutcome> {
  // 1. Canonical chain — what POST /guardians/link writes today.
  const guardians = await client
    .from("guardians")
    .select("id")
    .eq("user_id", query.userId)
    .eq("tenant_id", query.tenantId)
    .limit(GUARDIAN_ROW_SCAN_LIMIT);
  if (guardians.error) return { ok: false, error: guardians.error };

  const guardianIds = (Array.isArray(guardians.data) ? guardians.data : [])
    .map((row: { id?: unknown }) => row?.id)
    .filter((id: unknown): id is string =>
      typeof id === "string" && id.length > 0
    );

  if (guardianIds.length > 0) {
    const link = await client
      .from("student_guardians")
      .select("id")
      .eq("student_id", query.studentId)
      .eq("tenant_id", query.tenantId)
      .in("guardian_id", guardianIds)
      .limit(1);
    if (link.error) return { ok: false, error: link.error };
    if (Array.isArray(link.data) && link.data.length > 0) {
      return { ok: true, linked: true };
    }
  }

  // 2. Legacy table — pre-migration grants that are still real.
  const legacy = await client
    .from("parent_student_links")
    .select("id")
    .eq("parent_id", query.userId)
    .eq("student_id", query.studentId)
    .eq("tenant_id", query.tenantId)
    .maybeSingle();
  if (legacy.error) return { ok: false, error: legacy.error };

  return { ok: true, linked: !!legacy.data };
}
