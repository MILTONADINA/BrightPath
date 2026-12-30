import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { lockSchoolGrants } from '../auth/role-grants/role-grant-rules.helper';
import {
  grantSchools,
  schoolCapabilityGrants,
} from '../auth/role-grants/school-capability-grants.helper';
import { FINANCE_ADJUSTMENTS_LIST_A } from '../auth/role-grants/role-grant-module-adapters';
import { tenantLifecycleFromRow } from '../auth/tenant-active.guard';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  isSnapshotCurrent,
  snapshotFromRows,
  type AuthorityGenerationRow,
} from '../tenancy-lifecycle/authority-generation.helper';
import {
  evaluateLifecycleBoundary,
  loadLifecycleBoundaryState,
} from '../tenancy-lifecycle/lifecycle-boundary.helper';
import type { FinanceAdjustmentsPrincipal } from './finance-adjustments-admission.guard';

const logger = new Logger('FinanceEffectFence');

function refuse(p: FinanceAdjustmentsPrincipal, code: ErrorCode): never {
  logger.warn(
    JSON.stringify({
      event: 'finance.effect.denied',
      operationId: p.operationId,
      code,
    }),
  );
  throw new DomainException(
    code,
    'Authority for this money operation is no longer current',
  );
}

/**
 * INV-MONEY-026 / SEC-038. The caller MUST use its effect transaction client.
 * Tenant SHARE conflicts with lifecycle transitions' UPDATE lock. The school
 * advisory lock is the SAME lock used by role grant issue/revoke, including
 * append-only revocation facts (locking access_grants alone is insufficient).
 * Generation SHARE locks conflict with every bump's ON CONFLICT UPDATE.
 */
export async function fenceFinanceEffect(
  tx: Prisma.TransactionClient,
  p: FinanceAdjustmentsPrincipal,
): Promise<void> {
  if (!p.authoritySnapshot) refuse(p, ErrorCode.AUTHORITY_GENERATION_STALE);
  await fenceTenant(tx, p);
  await fenceGenerations(tx, p);
  await fenceGrant(tx, p);
}

async function fenceTenant(
  tx: Prisma.TransactionClient,
  p: FinanceAdjustmentsPrincipal,
) {
  const rows = await tx.$queryRaw<
    Array<{ status: string | null; is_active: boolean | null }>
  >(Prisma.sql`
    SELECT status, is_active FROM public.tenants
    WHERE id = ${p.tenantId}::uuid FOR SHARE
  `);
  const lifecycle = tenantLifecycleFromRow(rows[0]);
  if (lifecycle !== 'active') {
    refuse(
      p,
      lifecycle === 'suspended'
        ? ErrorCode.TENANT_SUSPENDED
        : ErrorCode.TENANT_RESTRICTED,
    );
  }
  const state = await loadLifecycleBoundaryState(tx, p.tenantId);
  const verdict = evaluateLifecycleBoundary(state, {}, new Date(), p.tenantId);
  if (verdict.verdict === 'deny') refuse(p, verdict.code);
}

async function fenceGenerations(
  tx: Prisma.TransactionClient,
  p: FinanceAdjustmentsPrincipal,
) {
  // Missing rows mean generation zero. Materialize a lockable baseline, without
  // incrementing an existing generation. If a revocation inserts first, RETURNING
  // is empty and its generation is compared normally; if we insert first its
  // bump cannot commit until this effect commits. Only OUR inserted baseline is
  // interpreted as the observed zero for this comparison (schema starts at one).
  const initialized: AuthorityGenerationRow[] = [];
  for (const [kind, id, reason] of [
    ['tenant', p.tenantId, 'TENANT_RESTRICTION'],
    ['principal', p.actorId, 'ROLE'],
  ] as const) {
    initialized.push(
      ...(await tx.$queryRaw<AuthorityGenerationRow[]>(Prisma.sql`
      INSERT INTO public.authority_generations
        (tenant_id, subject_kind, subject_id, generation, last_reason)
      VALUES (${p.tenantId}::uuid, ${kind}, ${id}::uuid, 1, ${reason})
      ON CONFLICT (tenant_id, subject_kind, subject_id) DO NOTHING
      RETURNING subject_kind, subject_id, generation
    `)),
    );
  }
  const locked = await tx.$queryRaw<AuthorityGenerationRow[]>(Prisma.sql`
    SELECT subject_kind, subject_id, generation FROM public.authority_generations
    WHERE tenant_id = ${p.tenantId}::uuid AND
      ((subject_kind = 'tenant' AND subject_id = ${p.tenantId}::uuid) OR
       (subject_kind = 'principal' AND subject_id = ${p.actorId}::uuid))
    ORDER BY subject_kind, subject_id FOR SHARE
  `);
  const current = snapshotFromRows(
    p.tenantId,
    p.actorId,
    locked.map((row) => ({
      ...row,
      generation: initialized.some(
        (r) =>
          r.subject_kind === row.subject_kind &&
          r.subject_id === row.subject_id,
      )
        ? 0n
        : row.generation,
    })),
  );
  if (
    locked.length !== 2 ||
    !p.authoritySnapshot ||
    !isSnapshotCurrent(p.authoritySnapshot, current)
  ) {
    refuse(p, ErrorCode.AUTHORITY_GENERATION_STALE);
  }
}

async function fenceGrant(
  tx: Prisma.TransactionClient,
  p: FinanceAdjustmentsPrincipal,
) {
  await lockSchoolGrants(tx, p.tenantId, p.organizationId);
  // Generic grant status/window transitions update the grant row rather than
  // appending a role revocation fact. Fence both writer protocols, bounded and
  // fail closed at overflow instead of trusting a truncated grant set.
  const grants = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT id FROM public.access_grants
    WHERE tenant_id = ${p.tenantId}::uuid AND organization_id = ${p.organizationId}::uuid
      AND principal_id = ${p.actorId}::uuid AND scope_kind = 'SCHOOL'
    ORDER BY id LIMIT 201 FOR SHARE
  `);
  if (grants.length === 0 || grants.length > 200)
    refuse(p, ErrorCode.FINANCE_CAPABILITY_DENIED);
  // Protect the school's active/archived/type scope from an ordinary UPDATE too.
  const school = await tx.$queryRaw<Array<{ id: string }>>(Prisma.sql`
    SELECT id FROM public.organizations
    WHERE id = ${p.organizationId}::uuid AND tenant_id = ${p.tenantId}::uuid
      AND type = 'school' AND is_active IS DISTINCT FROM false AND archived_at IS NULL
    FOR SHARE
  `);
  const leaves = grantSchools(
    await schoolCapabilityGrants(tx, {
      tenantId: p.tenantId,
      principalId: p.actorId,
      capabilities: FINANCE_ADJUSTMENTS_LIST_A[p.operationId] ?? [],
    }),
  );
  if (
    school.length !== 1 ||
    leaves.length !== 1 ||
    leaves[0] !== p.organizationId
  ) {
    refuse(p, ErrorCode.FINANCE_CAPABILITY_DENIED);
  }
}
