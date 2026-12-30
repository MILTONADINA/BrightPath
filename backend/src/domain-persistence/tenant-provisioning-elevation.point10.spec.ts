/**
 * ADR-007 Amendment 4 points 7 and 10 (INV-AUTHZ-152) at the commit: inside
 * the provisioning transaction the first-school condition is lifted only for
 * a use the server-side guard marked as admitted beyond the boot baseline, and
 * the bound step-up is spent exactly once either way.
 */
import { asPrisma } from '../common/testing/prisma-double.spec-helper';
import { ErrorCode } from '../common/errors/error-codes';
import { table } from '../auth/role-grants/role-grants.spec-helper';
import type { DomainPersistenceProvisionTenantDto } from './dto/domain-persistence-provision.dto';
import { consumeProvisioningElevation } from './tenant-provisioning-elevation.helper';
import { provisioningElevationFixture } from './tenant-provisioning-elevation.spec-helper';

const OPERATOR = '00000000-0000-4000-8000-000000000001';
const dto: DomainPersistenceProvisionTenantDto = {
  intent_id: '00000000-0000-4000-8000-000000000002',
  country_code: 'KE',
  institution_type: 'secondary',
  institution_name: 'Commit fixture',
  owner_contact_email: 'owner@fixture.example',
  topology: 'STANDALONE',
  legal_ack: true,
};

function world(existingTenants: number) {
  const elevation = provisioningElevationFixture(OPERATOR);
  elevation.issue(dto);
  const control_plane_audit_facts = table([], []);
  const access_grants = table(
    [
      {
        id: 'operator-grant',
        principal_id: OPERATOR,
        tenant_id: null,
        organization_id: null,
        scope_kind: 'PLATFORM',
        role: 'platform_operator',
        status: 'ACTIVE',
        granted_by: OPERATOR,
        effective_from: new Date(Date.now() - 60_000),
        effective_to: null,
      },
    ],
    [],
  );
  const profiles = table(
    [{ id: OPERATOR, status: 'active', archived_at: null }],
    [],
  );
  const $executeRaw = jest.fn(() => Promise.resolve(1));
  const tx = asPrisma({
    ...elevation,
    access_grants,
    profiles,
    platform_grant_revocations: table([], []),
    control_plane_audit_facts,
    tenants: { count: jest.fn(() => Promise.resolve(existingTenants)) },
    $executeRaw,
  });
  const spent = () => elevation.session_elevations.rows[0].consumed_at !== null;
  return { tx, elevation, control_plane_audit_facts, $executeRaw, spent };
}

const refused = (result: Promise<void>) =>
  expect(result).rejects.toMatchObject({
    code: ErrorCode.AUTH_ELEVATION_REQUIRED,
  });

describe('consumeProvisioningElevation beyond the first school (INV-AUTHZ-152)', () => {
  it('spends the bound step-up once for a further school marked as admitted beyond the baseline', async () => {
    const w = world(3);
    const use = { ...w.elevation.use, beyondBaseline: true };
    await expect(
      consumeProvisioningElevation(w.tx, use, dto),
    ).resolves.toBeUndefined();
    expect(w.$executeRaw).toHaveBeenCalledTimes(1);
    expect(w.spent()).toBe(true);
    expect(w.control_plane_audit_facts.rows).toEqual([
      expect.objectContaining({
        actor_id: OPERATOR,
        resource_id: dto.intent_id,
        outcome_code: 'ELEVATION_CONSUMED',
      }),
    ]);
    await refused(consumeProvisioningElevation(w.tx, use, dto));
  });

  it.each([
    ['no mark', {}],
    ['a false mark', { beyondBaseline: false }],
  ])(
    'refuses a further school with %s and spends nothing',
    async (_name, mark) => {
      const w = world(1);
      await refused(
        consumeProvisioningElevation(
          w.tx,
          { ...w.elevation.use, ...mark },
          dto,
        ),
      );
      expect(w.spent()).toBe(false);
      expect(w.control_plane_audit_facts.rows).toEqual([]);
    },
  );

  it('still admits the first school without the mark', async () => {
    const w = world(0);
    await expect(
      consumeProvisioningElevation(w.tx, w.elevation.use, dto),
    ).resolves.toBeUndefined();
    expect(w.spent()).toBe(true);
  });

  it('the mark never replaces the step-up: a different request, a consumed step-up and no session are refused', async () => {
    const other = world(2);
    await refused(
      consumeProvisioningElevation(
        other.tx,
        { ...other.elevation.use, beyondBaseline: true },
        { ...dto, institution_name: 'Another school' },
      ),
    );
    expect(other.spent()).toBe(false);

    const consumed = world(2);
    Object.assign(consumed.elevation.session_elevations.rows[0], {
      consumed_at: new Date(),
      revoked_at: new Date(),
    });
    await refused(
      consumeProvisioningElevation(
        consumed.tx,
        { ...consumed.elevation.use, beyondBaseline: true },
        dto,
      ),
    );

    const none = world(2);
    await refused(consumeProvisioningElevation(none.tx, undefined, dto));
    expect(none.spent()).toBe(false);
  });
});
