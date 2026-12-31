import { pinClockToNow } from '../principal-capabilities.spec-helper';
import {
  CONFLICT,
  RULE,
  SCHOOL_A,
  database,
  schoolGrant,
  services,
  tenantGrant,
} from './duty-held.spec-helper';

const revoked = { status: 'REVOKED' as const, version: 2 };
/** A duty no rule here pairs, so only the version and the state are judged. */
const apart = { operations: ['access.grant.read'] };

describe('J168 r2 AC2 reinstatement checks the rules in force (FR-019)', () => {
  pinClockToNow();

  it.each([
    ['platform', { platform: [RULE] }],
    ['school', { schools: { [SCHOOL_A]: [RULE] } }],
  ])(
    'J168 r2 AC2 refuses to reinstate a school grant against a tenant-wide one (%s rule)',
    async (_name, rules) => {
      const target = schoolGrant(revoked);
      const data = database({ ...rules, held: [tenantGrant(), target] });
      await expect(services(data).reinstate(target)).rejects.toMatchObject(
        CONFLICT,
      );
      expect(target.status).toBe('REVOKED');
      expect(data.events).toEqual([]);
    },
  );

  it('J168 r2 AC2 refuses to reinstate a tenant-wide grant against a school one', async () => {
    const target = tenantGrant(revoked);
    const data = database({
      schools: { [SCHOOL_A]: [RULE] },
      held: [schoolGrant(), target],
    });
    await expect(services(data).reinstate(target)).rejects.toMatchObject(
      CONFLICT,
    );
    expect(target.status).toBe('REVOKED');
  });

  it('J168 r2 AC2 with no rule in force reinstates as before', async () => {
    const target = schoolGrant(revoked);
    const data = database({ held: [tenantGrant(), target] });
    await expect(services(data).reinstate(target)).resolves.toMatchObject({
      status: 'ACTIVE',
    });
    expect(data.events).toHaveLength(1);
  });

  it('J168 r2 AC2 reinstates a grant that holds only one side of a rule', async () => {
    const target = schoolGrant(revoked);
    const data = database({ platform: [RULE], held: [target] });
    await expect(services(data).reinstate(target)).resolves.toMatchObject({
      status: 'ACTIVE',
    });
  });

  it('J168 r2 AC2 a stale version is still answered as a version conflict', async () => {
    const target = schoolGrant({ ...revoked, ...apart });
    const data = database({ platform: [RULE], held: [tenantGrant(), target] });
    await expect(services(data).reinstate(target, 1)).rejects.toMatchObject({
      code: 'ACCESS.GRANT.VERSION_CONFLICT',
    });
  });

  it('J168 r2 AC2 a grant that is not revoked is still answered as a version conflict', async () => {
    const target = schoolGrant({ version: 2, ...apart });
    const data = database({ platform: [RULE], held: [tenantGrant(), target] });
    await expect(services(data).reinstate(target)).rejects.toMatchObject({
      code: 'ACCESS.GRANT.VERSION_CONFLICT',
    });
  });

  it('J168 r2 AC2 a conflicting stale request is refused and writes nothing', async () => {
    const target = schoolGrant(revoked);
    const data = database({ platform: [RULE], held: [tenantGrant(), target] });
    await expect(services(data).reinstate(target, 1)).rejects.toMatchObject(
      CONFLICT,
    );
    expect(target).toMatchObject(revoked);
    expect(data.events).toEqual([]);
    expect(data.db.access_grants.updateMany).not.toHaveBeenCalled();
  });
});
