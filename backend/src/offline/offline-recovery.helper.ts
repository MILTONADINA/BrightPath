import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
  SetMetadata,
  UseGuards,
  applyDecorators,
} from '@nestjs/common';
import { ModuleRef, Reflector } from '@nestjs/core';
import { ApiResponse } from '@nestjs/swagger';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  OFFLINE_RECOVERY_POLICY_INPUT,
  OFFLINE_RECOVERY_UNAVAILABLE,
  decideAdmission,
  isOfflineRecoveryOperation,
  offlineBoundaryStatementForKeys,
  runtimeAdmittedTuples,
  type OfflineRecoveryBoundaryStatement,
  type OfflineRecoveryOperation,
  type OfflineRecoveryPolicyInput,
  type OfflineRecoveryProfileKey,
} from '../common/graph-offline-recovery-policy-helper';
import { resolveActorRoleRows } from '../common/organization-scope.helper';
import { offlineRecoveryDenialReason } from './offline-recovery-claims.helper';
import { PrismaService } from '../prisma/prisma.service';
import type {
  OfflineRecoveryAdmissionPageDto,
  OfflineRecoveryAdmissionTupleDto,
  OfflineRecoveryBoundaryDto,
} from './dto/offline-recovery.dto';

/**
 * BPA-OFFLINE-RECOVERY D3 - server-derived profile admission for every
 * offline-recovery route (features/feature-28-offline-recovery.md).
 *
 * FR-005: the governing profile is derived ONLY from the authenticated
 * principal's tenant, the leaf-school records the principal holds authority
 * in, and the release profile in force. No function here accepts a header,
 * locale, body or device value, so a client cannot select the profile.
 *
 * FR-003: every offline-recovery handler carries
 * `@OfflineRecoveryOperationGate(<operation>)`; the guard answers the single
 * typed unavailable outcome (RELEASE.OPERATION.DISABLED, 404, fixed copy, no
 * details) before the handler performs any domain read. There is no flag,
 * environment switch or rollback path that bypasses it.
 */

/** Upper bound on leaf schools read for one admission decision. */
export const OFFLINE_RECOVERY_MAX_SCHOOLS = 100;

/** Structural Prisma surface used here (PrismaService or a test double). */
export type OfflineRecoveryPrisma = Pick<
  PrismaService,
  'tenants' | 'schools' | 'user_roles'
>;

/**
 * FR-005: derive one profile key per leaf school the actor holds authority in.
 * Returns null (deny) when anything is unresolved: no tenant country, no role
 * row, a scoped organization without a leaf school, an empty institution
 * type, or more schools than the bound.
 */
export async function deriveOfflineRecoveryProfileKeys(
  prisma: OfflineRecoveryPrisma,
  tenantId: string | null | undefined,
  actorUserId: string | null | undefined,
  profileId: string,
): Promise<OfflineRecoveryProfileKey[] | null> {
  const scoped = await deriveOfflineRecoveryProfileScope(
    prisma,
    tenantId,
    actorUserId,
    profileId,
  );
  return scoped ? scoped.map((entry) => entry.key) : null;
}

/** One leaf school the actor holds authority in, with its derived key. */
export interface OfflineRecoveryScopedKey {
  readonly organizationId: string;
  readonly key: OfflineRecoveryProfileKey;
}

/**
 * FR-005 with the leaf-school identity kept: the same derivation as
 * deriveOfflineRecoveryProfileKeys, returning which school each key is for so
 * offline pack reads can carry the explicit school predicate.
 */
export async function deriveOfflineRecoveryProfileScope(
  prisma: OfflineRecoveryPrisma,
  tenantId: string | null | undefined,
  actorUserId: string | null | undefined,
  profileId: string,
): Promise<OfflineRecoveryScopedKey[] | null> {
  if (!tenantId || !actorUserId) return null;
  const tenant = await prisma.tenants.findUnique({
    where: { id: tenantId },
    select: { country_code: true },
  });
  const countryCode = tenant?.country_code?.trim();
  if (!countryCode) return null;

  const rows = await resolveActorRoleRows(prisma, tenantId, actorUserId);
  if (rows.length === 0) return null;
  const tenantWide = rows.some((row) => row.organization_id == null);
  const organizationIds = [
    ...new Set(
      rows
        .map((row) => row.organization_id)
        .filter((id): id is string => typeof id === 'string' && id !== ''),
    ),
  ];

  // Tenant predicate always; the school predicate is the actor's explicit
  // organization set unless the actor holds a tenant-wide row, in which case
  // every leaf school of the tenant must admit the operation.
  const schools = await prisma.schools.findMany({
    where: tenantWide
      ? { tenant_id: tenantId }
      : { tenant_id: tenantId, organization_id: { in: organizationIds } },
    select: { organization_id: true, type: true },
    orderBy: { organization_id: 'asc' },
    take: OFFLINE_RECOVERY_MAX_SCHOOLS + 1,
  });
  if (schools.length === 0 || schools.length > OFFLINE_RECOVERY_MAX_SCHOOLS) {
    return null;
  }
  if (!tenantWide) {
    const leafIds = new Set(schools.map((s) => s.organization_id));
    if (!organizationIds.every((id) => leafIds.has(id))) return null;
  }
  const scoped: OfflineRecoveryScopedKey[] = [];
  for (const school of schools) {
    const institutionType = school.type?.trim();
    if (!institutionType || !school.organization_id) return null;
    scoped.push({
      organizationId: school.organization_id,
      key: { countryCode, institutionType, profileId },
    });
  }
  return scoped;
}

/**
 * The admission check every offline-recovery controller calls (API
 * Requirements: `ProfileAdmissionPolicy.assert(tenant, school, operation)`).
 * Plain class (no DI token) so guarding a controller adds no provider.
 */
export class ProfileAdmissionPolicy {
  private readonly logger = new Logger('OfflineRecoveryAdmission');

  constructor(
    private readonly prisma: OfflineRecoveryPrisma,
    private readonly input: OfflineRecoveryPolicyInput = OFFLINE_RECOVERY_POLICY_INPUT,
    private readonly clock: () => Date = () => new Date(),
  ) {}

  /** True when the policy in force admits `operation` for any key at all. */
  private anyTupleFor(operation: OfflineRecoveryOperation): boolean {
    return runtimeAdmittedTuples(this.input).some(
      (tuple) => tuple.operation === operation,
    );
  }

  /** Assert for one already-known leaf school of the tenant. */
  async assert(
    tenantId: string,
    organizationId: string,
    operation: OfflineRecoveryOperation,
  ): Promise<void> {
    if (!this.anyTupleFor(operation))
      return this.deny(operation, 'tuple_absent');
    const tenant = await this.prisma.tenants.findUnique({
      where: { id: tenantId },
      select: { country_code: true },
    });
    const school = await this.prisma.schools.findFirst({
      where: { tenant_id: tenantId, organization_id: organizationId },
      select: { type: true },
    });
    const countryCode = tenant?.country_code?.trim();
    const institutionType = school?.type?.trim();
    if (!countryCode || !institutionType) {
      return this.deny(operation, 'profile_unresolved');
    }
    this.decide(
      [{ countryCode, institutionType, profileId: this.input.profileId }],
      operation,
    );
  }

  /** Assert for every leaf school the authenticated actor holds authority in. */
  async assertForActor(
    tenantId: string | null | undefined,
    actorUserId: string | null | undefined,
    operation: OfflineRecoveryOperation,
  ): Promise<void> {
    // In-process short-circuit: no tuple for the operation means no I/O.
    if (!this.anyTupleFor(operation))
      return this.deny(operation, 'tuple_absent');
    const keys = await deriveOfflineRecoveryProfileKeys(
      this.prisma,
      tenantId,
      actorUserId,
      this.input.profileId,
    );
    if (!keys) return this.deny(operation, 'profile_unresolved');
    this.decide(keys, operation);
  }

  private decide(
    keys: readonly OfflineRecoveryProfileKey[],
    operation: OfflineRecoveryOperation,
  ): void {
    const tuples = runtimeAdmittedTuples(this.input);
    const now = this.clock();
    for (const key of keys) {
      const verdict = decideAdmission(
        tuples,
        this.input.cohorts,
        key,
        operation,
        now,
      );
      if (!verdict.admitted) this.deny(operation, verdict.reason);
    }
  }

  /** Redacted denial: operation class, profile id, reason and code only. */
  private deny(operation: string, reason: string): never {
    const logged = isOfflineRecoveryOperation(operation)
      ? offlineRecoveryDenialReason(this.input, operation, reason)
      : reason;
    this.logger.warn(
      `offline_recovery_admission_denied operation_class=${operation} ` +
        `profile_id=${this.input.profileId} reason=${logged} ` +
        `code=${OFFLINE_RECOVERY_UNAVAILABLE.code}`,
    );
    throw offlineRecoveryUnavailable();
  }
}

/** The byte-identical typed unavailable outcome (O-53-4, DC-5). */
export function offlineRecoveryUnavailable(): DomainException {
  return new DomainException(
    ErrorCode.RELEASE_OPERATION_DISABLED,
    OFFLINE_RECOVERY_UNAVAILABLE.message,
  );
}

export const OFFLINE_RECOVERY_OPERATION_KEY = 'offline_recovery_operation';

interface OfflineRecoveryRequest {
  user?: { sub?: string | null; tenant_id?: string | null };
}

/**
 * Route guard: reads the handler's operation class and asserts admission for
 * the authenticated actor. It injects only Reflector and ModuleRef, which every
 * Nest module can resolve, so gating a handler adds no provider to any module
 * or TestingModule. PrismaService is looked up lazily and only when a tuple
 * for the operation exists; if it cannot be resolved the guard fails closed.
 */
@Injectable()
export class OfflineRecoveryAdmissionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly moduleRef: ModuleRef,
  ) {}

  /** Policy input in force; replaced only by the signed profile (ADR-007). */
  protected policyInput(): OfflineRecoveryPolicyInput {
    return OFFLINE_RECOVERY_POLICY_INPUT;
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const operation = this.reflector.get<unknown>(
      OFFLINE_RECOVERY_OPERATION_KEY,
      context.getHandler(),
    );
    if (!isOfflineRecoveryOperation(operation)) {
      throw offlineRecoveryUnavailable();
    }
    const req = context.switchToHttp().getRequest<OfflineRecoveryRequest>();
    await new ProfileAdmissionPolicy(
      this.lazyPrisma(),
      this.policyInput(),
    ).assertForActor(req.user?.tenant_id, req.user?.sub, operation);
    return true;
  }

  /** Fail-closed Prisma view: any read throws when Prisma is unavailable. */
  private lazyPrisma(): OfflineRecoveryPrisma {
    const resolvePrisma = (): OfflineRecoveryPrisma => {
      try {
        return this.moduleRef.get(PrismaService, { strict: false });
      } catch {
        throw offlineRecoveryUnavailable();
      }
    };
    return {
      get tenants() {
        return resolvePrisma().tenants;
      },
      get schools() {
        return resolvePrisma().schools;
      },
      get user_roles() {
        return resolvePrisma().user_roles;
      },
    };
  }
}

const OFFLINE_RECOVERY_404_DESCRIPTION =
  'RELEASE.OPERATION.DISABLED: the operation is not admitted for the school profile';

/**
 * Documents the typed 404 without overwriting a 404 the route already
 * documents (for example the grade-table 404 of ApiSyncPushBody): the gate
 * sits above the route's other decorators, so it is applied after them and
 * appends to their description.
 */
function ApiOfflineRecoveryUnavailable(): MethodDecorator {
  return (target, propertyKey, descriptor) => {
    const existing = Reflect.getMetadata(
      'swagger/apiResponse',
      descriptor.value as object,
    ) as Record<string, { description?: string }> | undefined;
    const prior = existing?.['404']?.description;
    return ApiResponse({
      status: 404,
      description: prior
        ? `${prior}; or ${OFFLINE_RECOVERY_404_DESCRIPTION}`
        : OFFLINE_RECOVERY_404_DESCRIPTION,
    })(target, propertyKey, descriptor);
  };
}

/** Marks a handler as an offline-recovery operation and gates it (FR-003). */
export function OfflineRecoveryOperationGate(
  operation: OfflineRecoveryOperation,
  // A route with its own admission rule passes a subclass (feature 57 intents).
  guard: typeof OfflineRecoveryAdmissionGuard = OfflineRecoveryAdmissionGuard,
): MethodDecorator {
  return applyDecorators(
    SetMetadata(OFFLINE_RECOVERY_OPERATION_KEY, operation),
    UseGuards(guard),
    ApiOfflineRecoveryUnavailable(),
  );
}

// ------------------------------------------- controller projections (FR-006)

/** snake_case projection of a boundary statement for the HTTP response. */
export function toOfflineRecoveryBoundaryDto(
  statement: OfflineRecoveryBoundaryStatement,
): OfflineRecoveryBoundaryDto {
  return {
    profile_id: statement.profileId,
    profile_generation: statement.profileGeneration,
    offline_capable_portion:
      statement.offlineCapablePortion === 'none'
        ? 'none'
        : [...statement.offlineCapablePortion],
    recovery_point: statement.recoveryPoint,
    attention_states_owner: statement.attentionStatesOwner,
    evidence_cohort_ids: [...statement.evidenceCohortIds],
  };
}

/** FR-005 + FR-006: the boundary statement for the authenticated actor. */
export async function offlineRecoveryBoundaryForActor(
  prisma: OfflineRecoveryPrisma,
  tenantId: string | null | undefined,
  actorUserId: string | null | undefined,
  input: OfflineRecoveryPolicyInput = OFFLINE_RECOVERY_POLICY_INPUT,
  now: Date = new Date(),
): Promise<OfflineRecoveryBoundaryDto> {
  // No admitted tuple at all: the statement is "none" without any read.
  const keys =
    runtimeAdmittedTuples(input).length === 0
      ? []
      : ((await deriveOfflineRecoveryProfileKeys(
          prisma,
          tenantId,
          actorUserId,
          input.profileId,
        )) ?? []);
  return toOfflineRecoveryBoundaryDto(
    offlineBoundaryStatementForKeys(input, keys, now),
  );
}

/**
 * Operator read of the admitted tuples in force (claim, operation ids and
 * cohort ids only), offset-cursor paginated, at most 100 per page.
 */
export function pageOfflineRecoveryAdmissions(
  input: OfflineRecoveryPolicyInput,
  limit: number | undefined,
  cursor: string | undefined,
  now: Date,
): OfflineRecoveryAdmissionPageDto {
  const size = Math.min(Math.max(limit ?? 25, 1), 100);
  const offset = cursor ? Number.parseInt(cursor, 10) || 0 : 0;
  const tuples = runtimeAdmittedTuples(input);
  const slice = tuples.slice(offset, offset + size);
  const data: OfflineRecoveryAdmissionTupleDto[] = slice.map((t) => {
    const cohort = input.cohorts.find((c) => c.cohortId === t.evidenceCohortId);
    return {
      profile_id: t.profileId,
      country_code: t.countryCode,
      institution_type: t.institutionType,
      catalogue_operation_id: t.operation,
      evidence_cohort_id: t.evidenceCohortId,
      effective_from: t.effectiveFrom.toISOString(),
      effective_to: t.effectiveTo ? t.effectiveTo.toISOString() : null,
      profile_generation: t.profileGeneration,
      stale:
        !cohort ||
        (!!cohort.supersededAt &&
          cohort.supersededAt.getTime() <= now.getTime()),
    };
  });
  const next = offset + slice.length;
  return { data, next_cursor: next < tuples.length ? String(next) : null };
}
