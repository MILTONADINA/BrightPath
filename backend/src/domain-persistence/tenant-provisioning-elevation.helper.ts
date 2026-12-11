import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import type { ReleaseControlBinding } from '../auth/web-credentials/session-elevation.policy';
import { elevationRequired } from '../auth/web-ceremonies/ceremony-errors.helper';
import { ELEVATION_WINDOW_MS } from '../auth/web-credentials/session-elevation.policy';
import { requestDigest } from './domain-persistence-identity.helper';
import type { DomainPersistenceProvisionTenantDto } from './dto/domain-persistence-provision.dto';
import { assertProvisioningOperator } from './tenant-provisioning-operator.helper';
import { writeControlAudit } from '../cohort-profiles/control-plane-audit.helper';

export interface ProvisioningElevationUse {
  readonly userId: string;
  readonly sessionId: string;
  /**
   * Amendment 4 point 10: the request is admitted by more than the boot
   * baseline, so the first-school condition is not applied.
   * Set only by the server-side guard, never from the request.
   */
  readonly beyondBaseline?: boolean;
}

/** Amendment 4 point 7: domain-separated operation, intent and exact semantic input. */
export function provisioningBinding(dto: DomainPersistenceProvisionTenantDto) {
  const operation = 'control-plane:platform.tenant.provision';
  return {
    idempotencyKey: `sha256:${requestDigest({ operation, intent_id: dto.intent_id })}`,
    evidenceDigest: `sha256:${requestDigest({
      operation,
      intent_id: dto.intent_id,
      country_code: dto.country_code,
      institution_type: dto.institution_type,
      institution_name: dto.institution_name,
      legal_ack: dto.legal_ack,
      topology: dto.topology,
      owner_contact_email: dto.owner_contact_email,
    })}`,
  };
}

/** A spent binding is committed with the aggregate, never by mere issuance or revocation. */
export async function firstSchoolOrRecordedRecovery(
  db: Pick<Prisma.TransactionClient, 'tenants' | 'session_elevations'>,
  userId: string,
  binding: ReleaseControlBinding,
): Promise<boolean> {
  if ((await db.tenants.count()) === 0) return true;
  return (
    (await db.session_elevations.findFirst({
      where: {
        tenant_id: null,
        user_id: userId,
        purpose: 'PLATFORM_TENANT_LIFECYCLE',
        bound_idempotency_key: binding.idempotencyKey,
        bound_evidence_digest: binding.evidenceDigest,
        consumed_at: { not: null },
        revoked_at: { not: null },
      },
      select: { id: true },
    })) !== null
  );
}

/** Resolution is not spend authority: every live binding is re-read at commit. */
async function elevationWhere(
  tx: Prisma.TransactionClient,
  use: ProvisioningElevationUse | undefined,
  dto: DomainPersistenceProvisionTenantDto,
  now: Date,
): Promise<Prisma.session_elevationsWhereInput> {
  if (!use) throw elevationRequired();
  const session = await tx.bff_sessions.findUnique({
    where: { id: use.sessionId, user_id: use.userId, tenant_id: null },
    select: {
      generation: true,
      state: true,
      principal_epoch: true,
      idle_expires_at: true,
      absolute_expires_at: true,
      principal: { select: { epoch: true } },
    },
  });
  if (
    !session ||
    session.state !== 'ACTIVE' ||
    !session.principal ||
    session.principal.epoch !== session.principal_epoch ||
    !(session.idle_expires_at > now) ||
    !(session.absolute_expires_at > now)
  )
    throw elevationRequired();
  await assertProvisioningOperator(tx, use.userId, now);
  const factors = await tx.mfa_factor_bindings.findMany({
    where: { user_id: use.userId, status: 'ACTIVE' },
    select: { provider_factor_id: true, factor_version: true },
    orderBy: { activated_at: 'asc' },
    take: 2,
  });
  if (factors.length === 0) throw elevationRequired();
  const binding = provisioningBinding(dto);
  return {
    tenant_id: null,
    user_id: use.userId,
    session_id: use.sessionId,
    session_generation: session.generation,
    purpose: 'PLATFORM_TENANT_LIFECYCLE',
    bound_idempotency_key: binding.idempotencyKey,
    bound_evidence_digest: binding.evidenceDigest,
    revoked_at: null,
    consumed_at: null,
    OR: factors.map((factor) => ({
      factor_id: factor.provider_factor_id,
      factor_version: factor.factor_version,
    })),
    granted_at: { lte: now, gt: new Date(now.getTime() - ELEVATION_WINDOW_MS) },
    expires_at: { gt: now },
  };
}

export async function assertProvisioningElevation(
  tx: Prisma.TransactionClient,
  use: ProvisioningElevationUse | undefined,
  dto: DomainPersistenceProvisionTenantDto,
): Promise<void> {
  const where = await elevationWhere(tx, use, dto, new Date());
  if ((await tx.session_elevations.count({ where })) !== 1)
    throw elevationRequired();
}

/** The lock, first-school check, spend and aggregate share ONE transaction. */
export async function consumeProvisioningElevation(
  tx: Prisma.TransactionClient,
  use: ProvisioningElevationUse | undefined,
  dto: DomainPersistenceProvisionTenantDto,
): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext('brightpath:first-school-provisioning'))`;
  // Point 7: first school only, unless point 10 admits a further school.
  if (use?.beyondBaseline !== true && (await tx.tenants.count()) !== 0)
    throw elevationRequired();
  await spendElevation(tx, use, dto);
}

/** Only the service's matching COMMITTED intent branch may spend for a read-only replay. */
export function consumeRecoveryElevation(
  db: Pick<PrismaService, '$transaction'>,
  use: ProvisioningElevationUse | undefined,
  dto: DomainPersistenceProvisionTenantDto,
): Promise<void> {
  return db.$transaction((tx) => spendElevation(tx, use, dto));
}

async function spendElevation(
  tx: Prisma.TransactionClient,
  use: ProvisioningElevationUse | undefined,
  dto: DomainPersistenceProvisionTenantDto,
): Promise<void> {
  const now = new Date();
  const where = await elevationWhere(tx, use, dto, now);
  const result = await tx.session_elevations.updateMany({
    where,
    data: { consumed_at: now, revoked_at: now },
  });
  if (result.count !== 1) throw elevationRequired();
  await writeControlAudit(tx, {
    action: 'platform.tenant.provision',
    resource_type: 'tenant_provisioning',
    resource_id: dto.intent_id,
    actor_id: use?.userId ?? null,
    outcome_code: 'ELEVATION_CONSUMED',
  });
}
