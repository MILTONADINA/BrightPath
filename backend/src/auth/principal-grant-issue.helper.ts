import { ConflictException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import { assertGrantKeepsDutiesApart } from './duty-conflicts/duty-grant-check.helper';
import {
  canonicalActor,
  canonicalPersonId,
  canonicalSchoolId,
} from './canonical-ids.helper';
import {
  assertNoDutyConflict,
  assertWithinCeiling,
  grantKey,
  type GrantShape,
  refuse,
} from './principal-capabilities.helper';
import { type GrantRecord, type GrantStore } from './principal-grant.store';
import { type PrincipalActor } from './principal-capabilities.guard';
import { type PrincipalCapabilitiesIssueGrantDto } from './dto/principal-capabilities.dto';
import type { PrincipalCapabilitiesService } from './principal-capabilities.service';

/**
 * The in-transaction body of PrincipalCapabilitiesService.issue (FEATURE-30
 * US-30.3, FR-009..FR-012), moved verbatim so the service stays under its
 * cap. The delegable-set derivation is passed in explicitly.
 */
export type GrantIssueDeps = Pick<PrincipalCapabilitiesService, 'delegableSet'>;

/**
 * The live read sees tenant-wide grants and, for a school grant, that school.
 * It cannot see the schools a tenant-wide grant covers, nor a grant that has
 * not started. So every duty held or scheduled is judged here, school by school
 * against the pairs in force there (FEATURE-30 FR-038).
 */
export async function assertNoHeldDutyConflict(
  s: GrantStore,
  grant: {
    tenantId: string;
    principalId: string;
    organizationId: string | null;
    operations: readonly string[];
    at: Date;
  },
): Promise<void> {
  const held = await s.findHeldDuties(grant);
  const dutiesAt = (school: string | null) =>
    held
      .filter((duty) => duty.organization_id === school)
      .flatMap((duty) => duty.operations);
  const tenantWide = dutiesAt(null);
  const schools = grant.organizationId
    ? [grant.organizationId]
    : [null, ...new Set(held.flatMap((duty) => duty.organization_id ?? []))];
  for (const school of schools) {
    const rules = await s.dutyConflicts(grant.tenantId, school);
    const here = dutiesAt(school);
    assertNoDutyConflict(
      // A tenant-wide grant meets a school's own rule only through a duty held
      // at that school (feature 82 FR-019).
      grant.organizationId || school === null
        ? rules
        : rules.filter(
            (rule) =>
              here.includes(rule.operation_a) ||
              here.includes(rule.operation_b),
          ),
      school === null ? tenantWide : [...tenantWide, ...here],
      grant.operations,
    );
  }
}

export async function issueGrantIn(
  deps: GrantIssueDeps,
  s: GrantStore,
  caller: PrincipalActor,
  body: PrincipalCapabilitiesIssueGrantDto,
  given: GrantShape,
  digest: string,
  now: Date,
): Promise<{ grant: GrantRecord; replayed: boolean }> {
  // One spelling before any comparison, lock key or query (FR-034).
  const actor = canonicalActor(caller);
  const dto = {
    ...body,
    principal_id: canonicalPersonId(body.principal_id),
  };
  const shape: GrantShape = {
    ...given,
    organization_id:
      given.organization_id && canonicalSchoolId(given.organization_id),
  };
  const prior = await s.findGrantByIntent(actor.tenantId, dto.intent_id);
  if (prior) {
    if (prior.request_digest !== digest) {
      throw new ConflictException({
        code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
      });
    }
    return { grant: prior, replayed: true };
  }
  if (dto.principal_id === actor.principalId) {
    refuse(
      ErrorCode.ACCESS_GRANT_SELF_ESCALATION,
      'You cannot grant access to yourself',
    );
  }
  const delegable = await deps.delegableSet(
    actor,
    shape.scope_kind,
    shape.organization_id,
    s,
    now,
  );
  if (delegable.authorityStamp !== dto.grantor_authority_stamp) {
    refuse(
      ErrorCode.ACCESS_GRANT_STALE_GRANTOR,
      'Your own access changed; reload and retry',
    );
  }
  assertWithinCeiling(delegable, shape);
  // Before any read of what the person holds, to the end of the write (FR-037).
  await s.lockPerson(actor.tenantId, dto.principal_id);
  const { grants: live, complete } = await s.findLiveGrantSet({
    tenantId: actor.tenantId,
    principalId: dto.principal_id,
    organizationId: shape.organization_id,
    at: now,
  });
  // "No live grant conflicts with (or duplicates) the new duty" is a set
  // decision: a read that hit its row cap cannot prove it, so it refuses.
  if (!complete) {
    refuse(
      ErrorCode.ACCESS_GRANT_DUTY_CONFLICT,
      'Too many live grants to check this combination (at most 199 may be held)',
    );
  }
  const conflicts = await s.dutyConflicts(
    actor.tenantId,
    shape.organization_id,
  );
  assertNoDutyConflict(
    conflicts,
    live.flatMap((g) => g.operations),
    shape.operations,
  );
  await assertNoHeldDutyConflict(s, {
    tenantId: actor.tenantId,
    principalId: dto.principal_id,
    organizationId: shape.organization_id,
    operations: shape.operations,
    at: now,
  });
  await assertGrantKeepsDutiesApart(s, {
    tenantId: actor.tenantId,
    principalId: dto.principal_id,
    organizationId: shape.organization_id,
    operations: shape.operations,
    at: now,
  });
  const key = grantKey(dto.principal_id, shape);
  if (live.some((g) => g.grant_key === key)) {
    refuse(
      ErrorCode.ACCESS_GRANT_DUPLICATE,
      'An identical grant already exists',
    );
  }
  const grant = await s.createGrant({
    ...shape,
    tenant_id: actor.tenantId,
    principal_id: dto.principal_id,
    status: 'ACTIVE',
    version: 1,
    parent_grant_id: null,
    granted_by: actor.principalId,
    intent_id: dto.intent_id,
    request_digest: digest,
    grant_key: key,
  });
  await s.appendEvent({
    tenant_id: actor.tenantId,
    organization_id: grant.organization_id,
    grant_id: grant.id,
    kind: 'ISSUED',
    from_version: null,
    to_version: 1,
    effective_at: shape.effective_from,
    actor_id: actor.principalId,
    intent_id: dto.intent_id,
    request_digest: digest,
    reason: null,
  });
  return { grant, replayed: false };
}
