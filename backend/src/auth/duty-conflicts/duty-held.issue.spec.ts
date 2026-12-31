import { pinClockToNow } from '../principal-capabilities.spec-helper';
import {
  CONFLICT,
  RULE,
  SCHOOL_A,
  SCHOOL_B,
  SCHOOL_OP,
  TENANT_OP,
  database,
  heldOps,
  schoolGrant,
  services,
  tenantGrant,
} from './duty-held.spec-helper';

const scopes = {
  platform: { platform: [RULE] },
  school: { schools: { [SCHOOL_A]: [RULE] } },
};

describe('J168 r2 AC1 a conflicting pair is refused in either order (FR-019)', () => {
  pinClockToNow();

  describe.each(Object.entries(scopes))('under a %s rule', (_name, rules) => {
    it('J168 r2 AC1 refuses tenant-wide first, then school', async () => {
      const data = database(rules);
      const { issue } = services(data);
      await expect(issue(null, [TENANT_OP])).resolves.toBeDefined();
      await expect(issue(SCHOOL_A, [SCHOOL_OP])).rejects.toMatchObject(
        CONFLICT,
      );
      expect(heldOps(data)).toBe(1);
    });

    it('J168 r2 AC1 refuses school first, then tenant-wide', async () => {
      const data = database(rules);
      const { issue } = services(data);
      await expect(issue(SCHOOL_A, [SCHOOL_OP])).resolves.toBeDefined();
      await expect(issue(null, [TENANT_OP])).rejects.toMatchObject(CONFLICT);
      expect(heldOps(data)).toBe(1);
    });
  });

  it('J168 r2 AC1 with no rule in force both orders are issued as before', async () => {
    const data = database();
    const { issue } = services(data);
    await issue(SCHOOL_A, [SCHOOL_OP]);
    await expect(issue(null, [TENANT_OP])).resolves.toBeDefined();
    expect(heldOps(data)).toBe(2);
  });

  it('J168 r2 AC1 a scheduled school grant is already held', async () => {
    const data = database({
      platform: [RULE],
      held: [schoolGrant({ effective_from: new Date('2027-01-01') })],
    });
    await expect(services(data).issue(null, [TENANT_OP])).rejects.toMatchObject(
      CONFLICT,
    );
  });

  it('J168 r2 AC1 a revoked or ended school grant is not held', async () => {
    const revoked = schoolGrant();
    const data = database({
      platform: [RULE],
      held: [
        revoked,
        schoolGrant({ effective_to: new Date('2026-01-01') }),
        schoolGrant({ status: 'REVOKED' }),
      ],
      revoked: [{ tenant_id: revoked.tenant_id, grant_id: revoked.id }],
    });
    await expect(
      services(data).issue(null, [TENANT_OP]),
    ).resolves.toBeDefined();
  });

  it('J168 r2 AC1 finds a conflicting grant beyond the first page', async () => {
    const filler = Array.from({ length: 200 }, (_v, i) =>
      schoolGrant({
        id: `0000-${String(i).padStart(4, '0')}`,
        operations: ['access.grant.read'],
      }),
    );
    const data = database({
      platform: [RULE],
      held: [...filler, schoolGrant({ id: 'zzzz', organization_id: SCHOOL_B })],
    });
    await expect(services(data).issue(null, [TENANT_OP])).rejects.toMatchObject(
      CONFLICT,
    );
  });

  it('J168 r2 AC1 takes the lock of that person before reading what they hold', async () => {
    const data = database({ platform: [RULE] });
    const { issue } = services(data);
    await issue(null, [TENANT_OP]);
    const lock = data.calls.findIndex((c) => c.startsWith('lock:'));
    expect(data.calls[lock]).toBe(
      'lock:access-duty:10000000-0000-4000-8000-000000000001:30000000-0000-4000-8000-000000000002',
    );
    expect(data.calls[lock + 1]).toBe('grants');
  });

  it('J168 r2 AC1 a school issue sees the tenant-wide grants', async () => {
    const data = database({
      platform: [RULE],
      held: [tenantGrant()],
    });
    await expect(
      services(data).issue(SCHOOL_B, [SCHOOL_OP]),
    ).rejects.toMatchObject(CONFLICT);
  });
});
