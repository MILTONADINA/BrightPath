import { staffedAt } from '../teacher/teaching-assignee.spec-helper';
// Test-only grant store for BP-ATTENDANCE-CAPTURE-001 (feature 01 FR-002).
// Never imported by src. The attendance write paths now read the capture
// grant (attendance-capture-grant.helper) before any class read; a spec that
// exercises a legitimate teacher's write supplies that teacher's grant here.

type Where = Record<string, unknown>;

export interface CaptureGrantHolder {
  /** principal_id of the grant; omitted: whoever the query asks for. */
  principal?: string;
  organizationId: string;
  /** tenant of the grant; omitted: whichever tenant the query asks for. */
  tenantId?: string;
  /** Default 'teacher', the only catalogue holder of the capability. */
  role?: string;
  revoked?: boolean;
}

function inList(want: unknown, have: unknown): boolean {
  if (want && typeof want === 'object' && 'in' in want) {
    return (want as { in: unknown[] }).in.includes(have);
  }
  return want === undefined || want === have;
}

/**
 * access_grants / access_grant_revocations / organizations models that hold
 * the given current SCHOOL grants and apply the predicates the grant reader
 * sends (tenant, principal, scope, role, status; revocations by grant id;
 * schools by id and, when the holder names one, tenant). Spread into a
 * spec's Prisma mock.
 */
export function captureGrantStore(holders: CaptureGrantHolder[]) {
  const grantId = (i: number) => `capture-grant-${i}`;
  return {
    // The class check reads the school's calendar day (assignment end). A spec
    // that needs another zone declares its own `tenants` after spreading this.
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
    },
    access_grants: {
      findMany: jest.fn((args: { where: Where }) => {
        const where = args.where;
        return Promise.resolve(
          holders
            .map((h, i) => ({
              id: grantId(i),
              tenant_id: h.tenantId ?? where.tenant_id,
              principal_id: h.principal ?? where.principal_id,
              organization_id: h.organizationId,
              role: h.role ?? 'teacher',
            }))
            .filter(
              (r) =>
                r.tenant_id === where.tenant_id &&
                r.principal_id === where.principal_id &&
                where.scope_kind === 'SCHOOL' &&
                where.status === 'ACTIVE' &&
                inList(where.role, r.role),
            ),
        );
      }),
    },
    access_grant_revocations: {
      findMany: jest.fn((args: { where: Where }) =>
        Promise.resolve(
          holders
            .map((h, i) => ({
              revoked: h.revoked === true,
              grant_id: grantId(i),
            }))
            .filter((r) => r.revoked && inList(args.where.grant_id, r.grant_id))
            .map(({ grant_id }) => ({ grant_id })),
        ),
      ),
    },
    organizations: {
      findMany: jest.fn((args: { where: Where }) =>
        Promise.resolve(
          holders
            .filter(
              (h, i, all) =>
                all.findIndex((o) => o.organizationId === h.organizationId) ===
                i,
            )
            .filter((h) => inList(args.where.id, h.organizationId))
            .filter(
              (h) =>
                h.tenantId === undefined || h.tenantId === args.where.tenant_id,
            )
            .map((h) => ({
              id: h.organizationId,
              type: 'school',
              is_active: true,
              archived_at: null,
            })),
        ),
      ),
    },
  };
}

/**
 * One current teacher capture grant for whoever is asking, in a school of its
 * own: for specs whose subject is not the grant (the sync protocol with a
 * mocked upsert), so the record-independent admission passes.
 */
export const ANY_TEACHER_CAPTURE: CaptureGrantHolder[] = [
  { organizationId: 'capture-school' },
];

/** A current teacher capture grant in the fixtures' `organization-1`. */
export const ORGANIZATION_1_TEACHER_CAPTURE: CaptureGrantHolder[] = [
  { organizationId: 'organization-1' },
];

/**
 * The grant store plus a live teaching assignment to whatever class is asked
 * (no homeroom staff row; a class_subjects row): a teacher who holds the
 * capture grant AND is assigned, which is what a capture now needs (a
 * privileged role row no longer bypasses the assignment). For specs whose
 * subject is not the grant or the assignment.
 */
export function capturingTeacher(holders: CaptureGrantHolder[]) {
  return staffedAt(
    {
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      class_subjects: {
        findFirst: jest.fn().mockResolvedValue({ id: 'capture-assignment' }),
      },
      ...captureGrantStore(holders),
    },
    ...holders.map((holder) => holder.organizationId),
  );
}
