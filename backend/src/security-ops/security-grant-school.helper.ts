import { NamedApproverService } from '../approver-grants/named-approver.service';
import { approverOperation } from '../approver-grants/approver-families';
import {
  schoolsWhereCapabilityHeld,
  type CapabilityHoldingClient,
} from '../auth/role-grants/school-capability-holding.helper';
import { SECURITY_OPERATIONS_CAPABILITIES } from '../common/capabilities/security-operations.capabilities';
import type { PrismaService } from '../prisma/prisma.service';

/** The nomination families of feature 33. */
const SECURITY_FAMILIES = [
  'security.round_assignments',
  'security.entry_procedures',
  'security.work_order_types',
  'security.facility_safety',
  'security.retention_policy',
] as const;

/** More candidate schools than this are not answered. */
const SCHOOL_BOUND = 200;

/** The schools where the person's own live grants hold a security capability. */
async function capabilitySchools(
  tx: CapabilityHoldingClient,
  tenantId: string,
  userId: string,
): Promise<string[]> {
  const now = new Date();
  const schools = new Set<string>();
  for (const capability of SECURITY_OPERATIONS_CAPABILITIES) {
    const held = await schoolsWhereCapabilityHeld(
      tenantId,
      capability,
      userId,
      now,
      tx,
      true,
    );
    for (const school of held) schools.add(school);
  }
  return [...schools];
}

/**
 * The schools whose live security nomination names the person. The read only
 * finds where to ask: NamedApproverService decides each school and family.
 */
async function nominationSchools(
  tx: CapabilityHoldingClient,
  tenantId: string,
  userId: string,
): Promise<string[]> {
  const rows = await tx.access_grants.findMany({
    where: {
      tenant_id: tenantId,
      principal_id: userId,
      scope_kind: 'SCHOOL',
      role: null,
      status: 'ACTIVE',
      OR: SECURITY_FAMILIES.map((family) => ({
        operations: { has: approverOperation(family) },
      })),
    },
    select: { organization_id: true, operations: true },
    orderBy: { id: 'asc' },
    take: SCHOOL_BOUND + 1,
  });
  if (rows.length > SCHOOL_BOUND) return [];
  const named = new NamedApproverService(tx as unknown as PrismaService, {
    user: { tenant_id: tenantId },
  });
  const schools = new Set<string>();
  for (const row of rows) {
    const school = row.organization_id;
    if (!school || schools.has(school)) continue;
    for (const family of SECURITY_FAMILIES) {
      if (!row.operations.includes(approverOperation(family))) continue;
      if (await named.isNamedApprover(school, family, userId)) {
        schools.add(school);
        break;
      }
    }
  }
  return [...schools];
}

/** Feature 33 AC-SCHOOL-LIST: the only schools a request may name. */
export async function securitySchools(
  tx: CapabilityHoldingClient,
  tenantId: string,
  userId: string,
): Promise<string[]> {
  if (!tenantId || !userId) return [];
  const all = new Set([
    ...(await capabilitySchools(tx, tenantId, userId)),
    ...(await nominationSchools(tx, tenantId, userId)),
  ]);
  return [...all];
}

/**
 * Feature 30 FR-073, feature 33 AC-SCHOOL-PICK (PROVISIONAL). A named school is
 * answered only when it is one of the person's own. With none named: the one
 * grant school, else (no grant anywhere) the one nomination school; several
 * answer null and the route refuses. This only finds the school: each
 * capability, nomination and second factor is still decided by its own reader.
 */
export async function securityGrantSchool(
  tx: CapabilityHoldingClient,
  tenantId: string,
  userId: string,
  chosen?: string,
): Promise<string | null> {
  if (chosen !== undefined) {
    const own = await securitySchools(tx, tenantId, userId);
    return own.includes(chosen) ? chosen : null;
  }
  const granted = await capabilitySchools(tx, tenantId, userId);
  const schools = granted.length
    ? granted
    : await nominationSchools(tx, tenantId, userId);
  return schools.length === 1 ? schools[0] : null;
}
