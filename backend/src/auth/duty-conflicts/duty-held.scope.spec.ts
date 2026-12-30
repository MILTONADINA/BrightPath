import {
  OTHER,
  pinClockToNow,
  T2,
} from '../principal-capabilities.spec-helper';
import {
  CONFLICT,
  RULE,
  SCHOOL_A,
  SCHOOL_B,
  SCHOOL_OP,
  TENANT_OP,
  database,
  schoolGrant,
  services,
  tenantGrant,
} from './duty-held.spec-helper';

describe('J168 r2 AC4 every read stays in its tenant, person and school', () => {
  pinClockToNow();

  it.each([
    ['another tenant', { tenant_id: T2 }],
    ['another person', { principal_id: OTHER }],
  ])('J168 r2 AC4 never counts a grant of %s', async (_name, foreign) => {
    const data = database({
      platform: [RULE],
      held: [schoolGrant(foreign), tenantGrant(foreign)],
    });
    await expect(
      services(data).issue(null, [TENANT_OP]),
    ).resolves.toBeDefined();
    await expect(
      services(
        database({ platform: [RULE], held: [tenantGrant(foreign)] }),
      ).issue(SCHOOL_A, [SCHOOL_OP]),
    ).resolves.toBeDefined();
  });

  it('J168 r2 AC4 a school issue never counts another school', async () => {
    const data = database({
      platform: [{ operation_a: SCHOOL_OP, operation_b: 'access.grant.read' }],
      held: [schoolGrant({ organization_id: SCHOOL_B })],
    });
    await expect(
      services(data).issue(SCHOOL_A, ['access.grant.read']),
    ).resolves.toBeDefined();
  });

  it('J168 r2 AC4 a tenant-wide issue never applies one school rule to another school', async () => {
    const data = database({
      schools: { [SCHOOL_A]: [RULE] },
      held: [
        schoolGrant({ organization_id: SCHOOL_B }),
        schoolGrant({ operations: ['access.grant.read'] }),
      ],
    });
    await expect(
      services(data).issue(null, [TENANT_OP]),
    ).resolves.toBeDefined();
  });

  it('J168 r2 AC4 duties at two different schools never conflict', async () => {
    const data = database({
      platform: [{ operation_a: SCHOOL_OP, operation_b: 'access.grant.read' }],
      held: [
        schoolGrant(),
        schoolGrant({
          organization_id: SCHOOL_B,
          operations: ['access.grant.read'],
        }),
      ],
    });
    await expect(
      services(data).issue(null, [TENANT_OP]),
    ).resolves.toBeDefined();
  });

  it('J168 r2 AC4 a school rule does not bind two tenant-wide duties', async () => {
    const data = database({
      schools: {
        [SCHOOL_A]: [
          {
            operation_a: 'access.tenant_grant.issue',
            operation_b: TENANT_OP,
          },
        ],
      },
      held: [schoolGrant({ operations: ['access.grant.read'] })],
    });
    await expect(
      services(data).issue(null, ['access.tenant_grant.issue', TENANT_OP]),
    ).resolves.toBeDefined();
  });

  it('J168 r2 AC4 a revocation fact of another tenant hides nothing', async () => {
    const live = schoolGrant();
    const data = database({
      platform: [RULE],
      held: [live],
      revoked: [{ tenant_id: T2, grant_id: live.id }],
    });
    await expect(services(data).issue(null, [TENANT_OP])).rejects.toMatchObject(
      CONFLICT,
    );
  });
});
