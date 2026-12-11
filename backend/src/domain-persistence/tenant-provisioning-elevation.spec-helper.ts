import { matches, table } from '../auth/role-grants/role-grants.spec-helper';
import type { DomainPersistenceProvisionTenantDto } from './dto/domain-persistence-provision.dto';
import { provisioningBinding } from './tenant-provisioning-elevation.helper';

/** Predicate-aware session/factor/elevation delegates for legitimate callers. */
export function provisioningElevationFixture(userId: string) {
  const sessionId = '00000000-0000-4000-8000-0000000000ee';
  const now = Date.now();
  const bff_sessions = table(
    [
      {
        id: sessionId,
        user_id: userId,
        tenant_id: null,
        state: 'ACTIVE',
        generation: 1,
        principal_epoch: 1,
        principal: { epoch: 1 },
        idle_expires_at: new Date(now + 3600_000),
        absolute_expires_at: new Date(now + 3600_000),
      },
    ],
    [],
  );
  const mfa_factor_bindings = table(
    [
      {
        user_id: userId,
        status: 'ACTIVE',
        provider_factor_id: 'factor',
        factor_version: 1,
      },
    ],
    [],
  );
  const elevations = table([], []);
  const session_elevations = {
    ...elevations,
    updateMany: jest.fn(
      (args: {
        where: Record<string, unknown>;
        data: Record<string, unknown>;
      }) => {
        const hits = elevations.rows.filter((r) => matches(r, args.where));
        hits.forEach((r) => Object.assign(r, args.data));
        return Promise.resolve({ count: hits.length });
      },
    ),
  };
  const use = { userId, sessionId };
  const issue = (dto: DomainPersistenceProvisionTenantDto) => {
    const binding = provisioningBinding(dto);
    session_elevations.rows.splice(0, session_elevations.rows.length, {
      tenant_id: null,
      user_id: userId,
      session_id: sessionId,
      session_generation: 1,
      purpose: 'PLATFORM_TENANT_LIFECYCLE',
      factor_id: 'factor',
      factor_version: 1,
      granted_at: new Date(Date.now() - 100),
      expires_at: new Date(Date.now() + 60_000),
      revoked_at: null,
      consumed_at: null,
      bound_idempotency_key: binding.idempotencyKey,
      bound_evidence_digest: binding.evidenceDigest,
    });
    return use;
  };
  return { bff_sessions, mfa_factor_bindings, session_elevations, use, issue };
}
