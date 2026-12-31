import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import type { CreatedAtCursor } from '../common/keyset-pagination.helper';
import { usageCounterNumber } from './usage-counter-value.helper';
import { financeForbidden } from './finance-refusal';

export interface HouseholdRow {
  id: string;
  tenant_id: string;
  name: string | null;
  primary_address: string | null;
  primary_phone: string | null;
  billing_email: string | null;
  created_at: Date | null;
}

type HouseholdScopeReader = Pick<PrismaService, '$queryRaw'>;

function requireScope(
  scope: ActorOrganizationScope | undefined,
): ActorOrganizationScope {
  if (!scope || (!scope.tenantWide && scope.organizationIds.length === 0)) {
    throw financeForbidden('Household organization scope is required');
  }
  return scope;
}

function visibleHouseholdSql(scope: ActorOrganizationScope): Prisma.Sql {
  if (scope.tenantWide) return Prisma.empty;
  const ids = scope.organizationIds.map((id) => Prisma.sql`${id}::uuid`);
  return Prisma.sql`
    AND EXISTS (
      SELECT 1
      FROM household_students visible_hs
      JOIN students visible_student
        ON visible_student.id = visible_hs.student_id
       AND visible_student.tenant_id = visible_hs.tenant_id
       AND visible_student.deleted_at IS NULL
      WHERE visible_hs.tenant_id = h.tenant_id
        AND visible_hs.household_id = h.id
        AND visible_hs.deleted_at IS NULL
        AND visible_student.organization_id IN (${Prisma.join(ids)})
    )
    AND NOT EXISTS (
      SELECT 1
      FROM household_students denied_hs
      LEFT JOIN students denied_student
        ON denied_student.id = denied_hs.student_id
       AND denied_student.tenant_id = denied_hs.tenant_id
       AND denied_student.deleted_at IS NULL
      WHERE denied_hs.tenant_id = h.tenant_id
        AND denied_hs.household_id = h.id
        AND denied_hs.deleted_at IS NULL
        AND (
          denied_student.id IS NULL
          OR denied_student.organization_id NOT IN (${Prisma.join(ids)})
        )
    )
  `;
}

function householdCursorSql(
  tenantId: string,
  cursor: CreatedAtCursor | null,
  visible: Prisma.Sql,
): Prisma.Sql {
  if (!cursor) return Prisma.empty;
  // API-PAGE-AC-002: the inner `h` shadows the page's `h`, so the cursor
  // household must pass the same visibility predicate as a listed one.
  const boundary = Prisma.sql`(
    SELECT COALESCE(h.created_at, '-infinity'::timestamptz), h.id
    FROM households h
    WHERE h.id = ${cursor.id}::uuid
      AND h.tenant_id = ${tenantId}::uuid
      ${visible}
  )`;
  return cursor.inclusive
    ? Prisma.sql`AND (COALESCE(h.created_at, '-infinity'::timestamptz), h.id) <= ${boundary}`
    : Prisma.sql`AND (COALESCE(h.created_at, '-infinity'::timestamptz), h.id) < ${boundary}`;
}

/** Page only households whose complete active student membership is covered. */
export async function listHouseholdsForScope(
  prisma: HouseholdScopeReader,
  tenantId: string,
  scopeInput: ActorOrganizationScope | undefined,
  limit: number,
  cursor: CreatedAtCursor | null,
): Promise<{ rows: HouseholdRow[]; total: number }> {
  const scope = requireScope(scopeInput);
  const organizationPredicate = visibleHouseholdSql(scope);
  const [rows, totals] = await Promise.all([
    prisma.$queryRaw<HouseholdRow[]>(Prisma.sql`
      SELECT h.id, h.tenant_id, h.name, h.primary_address, h.primary_phone,
             h.billing_email, h.created_at
      FROM households h
      WHERE h.tenant_id = ${tenantId}::uuid
        ${organizationPredicate}
        ${householdCursorSql(tenantId, cursor, organizationPredicate)}
      ORDER BY h.created_at DESC NULLS LAST, h.id DESC
      LIMIT ${limit + 1}
    `),
    prisma.$queryRaw<Array<{ total: bigint }>>(Prisma.sql`
      SELECT COUNT(*)::bigint AS total
      FROM households h
      WHERE h.tenant_id = ${tenantId}::uuid
        ${organizationPredicate}
    `),
  ]);
  return { rows, total: usageCounterNumber(totals[0]?.total ?? 0n) };
}

/**
 * Lock and authorize a concrete household. School-scoped callers must cover
 * every active linked student's canonical school; an unlinked or unresolved
 * household has no truthful school authority and is denied.
 */
export async function assertHouseholdCovered(
  prisma: HouseholdScopeReader,
  tenantId: string,
  householdId: string,
  scopeInput: ActorOrganizationScope | undefined,
): Promise<void> {
  const scope = requireScope(scopeInput);
  const household = await prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT id
    FROM households
    WHERE id = ${householdId}::uuid
      AND tenant_id = ${tenantId}::uuid
    FOR UPDATE
  `);
  if (!household[0]) throw new NotFoundException('Household not found');
  if (scope.tenantWide) return;

  const memberships = await prisma.$queryRaw<
    Array<{ organization_id: string | null }>
  >(Prisma.sql`
    SELECT student.organization_id
    FROM household_students hs
    LEFT JOIN students student
      ON student.id = hs.student_id
     AND student.tenant_id = hs.tenant_id
     AND student.deleted_at IS NULL
    WHERE hs.tenant_id = ${tenantId}::uuid
      AND hs.household_id = ${householdId}::uuid
      AND hs.deleted_at IS NULL
  `);
  if (
    memberships.length === 0 ||
    memberships.some(
      (row) =>
        !row.organization_id ||
        !scopeCoversOrganization(scope, row.organization_id),
    )
  ) {
    throw financeForbidden(
      'Finance authority is required for every household school',
    );
  }
}

/** A newly unlinked household is tenant-global until a school is attached. */
export function assertCanCreateHousehold(
  scopeInput: ActorOrganizationScope | undefined,
): void {
  const scope = requireScope(scopeInput);
  if (!scope.tenantWide) {
    throw financeForbidden(
      'Tenant-wide authority is required to create an unlinked household',
    );
  }
}
