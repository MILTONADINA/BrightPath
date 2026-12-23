import { Logger } from '@nestjs/common';
import * as grantStore from '../auth/principal-grant.store';
import { ErrorCode } from '../common/errors/error-codes';
import { approverOperation } from './approver-families';
import { ApproverGrantsService } from './approver-grants.service';
import { NamedApproverService } from './named-approver.service';
import {
  actor,
  FAMILY,
  input,
  PERSON,
  SCHOOL,
  TENANT,
  world,
} from './approver-grants.spec-helper';

/** feature-30 FR-024 with feature-82 FR-017: a duty rule in force refuses a
 * nomination, wherever the grant store reads that rule from.
 */
const HELD = 'BP-FIN-CORRECTION-001:APPROVE';
const PAIR = { operation_a: HELD, operation_b: approverOperation(FAMILY) };

function holder() {
  const w = world();
  w.seed({
    role: 'finance_approver',
    principal_id: PERSON,
    operations: [HELD],
  });
  return w;
}

beforeAll(() => {
  jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
});
afterEach(() => jest.restoreAllMocks());

/** feature-30 FR-037: the pair can also be made in the other order. */
describe('a forbidden duty granted after the nomination (FR-037)', () => {
  type World = ReturnType<typeof world>;
  const admits = (w: World) =>
    new NamedApproverService(w.prisma, {
      user: { tenant_id: TENANT },
    }).isNamedApprover(SCHOOL, FAMILY, PERSON);
  function namedWithPair(organizationId: string | null = null) {
    const w = world();
    w.nominated();
    w.db.access_duty_conflicts.rows.push({
      ...PAIR,
      tenant_id: TENANT,
      organization_id: organizationId,
    });
    return w;
  }
  const grantTenantWide = (w: World, over: Record<string, unknown> = {}) =>
    w.seed({
      scope_kind: 'TENANT',
      organization_id: null,
      role: null,
      principal_id: PERSON,
      operations: [HELD],
      ...over,
    });

  it.each([
    ['a tenant-wide pair', null],
    ['a pair recorded for the school', SCHOOL],
  ])('stops admitting the person under %s', async (_label, organizationId) => {
    const w = namedWithPair(organizationId);
    await expect(admits(w)).resolves.toBe(true);
    grantTenantWide(w);
    await expect(admits(w)).resolves.toBe(false);
  });

  it.each([
    ['not started', { effective_from: new Date('2027-01-01T00:00:00.000Z') }],
    ['ended', { effective_to: new Date('2026-12-01T00:00:00.000Z') }],
    ['revoked', { status: 'REVOKED' }],
  ])('keeps admitting while the other duty is %s', async (_label, over) => {
    const w = namedWithPair();
    grantTenantWide(w, over);
    await expect(admits(w)).resolves.toBe(true);
  });

  it('stops admitting when the other duty is given at the school', async () => {
    const w = namedWithPair();
    w.seed({ role: 'teacher', principal_id: PERSON, operations: [HELD] });
    await expect(admits(w)).resolves.toBe(false);
  });

  const SCHOOL_KEY = `access-role-grants:${TENANT}:${SCHOOL}`;
  const PERSON_KEY = `access-duty:${TENANT}:${PERSON}`;
  const lockKeys = (w: World): string[] =>
    w.db.$executeRaw.mock.calls.map(([query]) =>
      String([Reflect.get(Object(query), 'values')].flat()[0]),
    );
  const lockedAt = (w: World, key: string) =>
    w.db.$executeRaw.mock.invocationCallOrder[lockKeys(w).indexOf(key)];
  /** When the first read of every duty the person holds ran: the person's rows
   * with no family filter (the duplicate check filters on one family). */
  const firstHeldRead = (w: World) => {
    const index = w.db.access_grants.findMany.mock.calls.findIndex(
      ([args]) => args.where?.principal_id === PERSON && !args.where.operations,
    );
    return w.db.access_grants.findMany.mock.invocationCallOrder[index];
  };

  it('takes the person lock before it reads any duty', async () => {
    const w = world();
    await new ApproverGrantsService(w.prisma).issue(actor(), input());
    expect(lockKeys(w)).toContain(PERSON_KEY);
    expect(lockedAt(w, PERSON_KEY)).toBeLessThan(firstHeldRead(w));
    expect(lockedAt(w, PERSON_KEY)).toBeLessThan(
      w.db.access_duty_conflicts.findMany.mock.invocationCallOrder[0],
    );
    expect(lockedAt(w, SCHOOL_KEY)).toBeLessThan(lockedAt(w, PERSON_KEY));
  });

  it('a check inside a write takes the school lock, the person lock, then the clock', async () => {
    const w = world();
    w.nominated();
    await expect(
      new NamedApproverService(w.prisma, {
        user: { tenant_id: TENANT },
      }).isNamedApprover(SCHOOL, FAMILY, PERSON, w.tx),
    ).resolves.toBe(true);
    expect(lockKeys(w)).toEqual([SCHOOL_KEY, PERSON_KEY]);
    expect(lockedAt(w, PERSON_KEY)).toBeLessThan(
      w.db.$queryRaw.mock.invocationCallOrder[0],
    );
  });

  it('a check outside a write takes no lock', async () => {
    const w = world();
    w.nominated();
    await expect(admits(w)).resolves.toBe(true);
    expect(lockKeys(w)).toEqual([]);
  });
});

describe('duty rules in force and nominations (FR-024)', () => {
  it('refuses a nomination that a rule only the grant store knows forbids', async () => {
    const w = holder();
    const create = grantStore.createPrismaGrantStore;
    const inForce = jest.fn(() => Promise.resolve([PAIR]));
    jest
      .spyOn(grantStore, 'createPrismaGrantStore')
      .mockImplementation((client) => ({
        ...create(client),
        dutyConflicts: inForce,
      }));
    const before = w.db.access_grants.rows.length;
    await expect(
      new ApproverGrantsService(w.prisma).issue(actor(), input()),
    ).rejects.toMatchObject({ code: ErrorCode.ACCESS_GRANT_DUTY_CONFLICT });
    expect(inForce).toHaveBeenCalledWith(TENANT, SCHOOL);
    expect(w.db.access_grants.rows).toHaveLength(before);
  });

  it('still refuses a recorded pair', async () => {
    const w = holder();
    w.db.access_duty_conflicts.rows.push({
      ...PAIR,
      tenant_id: TENANT,
      organization_id: null,
    });
    await expect(
      new ApproverGrantsService(w.prisma).issue(actor(), input()),
    ).rejects.toMatchObject({ code: ErrorCode.ACCESS_GRANT_DUTY_CONFLICT });
  });

  /** A duty the person holds tenant-wide, with the pair recorded. */
  function tenantWide(over: Record<string, unknown> = {}) {
    const w = world();
    const duty = w.seed({
      scope_kind: 'TENANT',
      organization_id: null,
      role: null,
      principal_id: PERSON,
      operations: [HELD],
      ...over,
    });
    w.db.access_duty_conflicts.rows.push({
      ...PAIR,
      tenant_id: TENANT,
      organization_id: null,
    });
    return { w, duty };
  }
  const name = (w: ReturnType<typeof world>) =>
    new ApproverGrantsService(w.prisma).issue(actor(), input());

  it('refuses a nomination against a duty held tenant-wide', async () => {
    const { w } = tenantWide();
    const before = w.db.access_grants.rows.length;
    await expect(name(w)).rejects.toMatchObject({
      code: ErrorCode.ACCESS_GRANT_DUTY_CONFLICT,
    });
    expect(w.db.access_grants.rows).toHaveLength(before);
  });

  it('refuses a nomination against a tenant-wide duty that has not started yet', async () => {
    const { w } = tenantWide({
      effective_from: new Date('2027-01-01T00:00:00.000Z'),
    });
    await expect(name(w)).rejects.toMatchObject({
      code: ErrorCode.ACCESS_GRANT_DUTY_CONFLICT,
    });
  });

  it.each([
    ['another tenant', { tenant_id: '10000000-0000-4000-8000-000000000002' }],
    [
      'another person',
      { principal_id: '30000000-0000-4000-8000-000000000003' },
    ],
    ['an ended window', { effective_to: new Date('2026-12-01T00:00:00.000Z') }],
    ['a revoked status', { status: 'REVOKED' }],
  ])('a tenant-wide duty of %s does not count', async (_label, over) => {
    const { w } = tenantWide(over);
    await expect(name(w)).resolves.toMatchObject({ principal_id: PERSON });
  });

  it('a tenant-wide duty with a withdrawal fact does not count', async () => {
    const { w, duty } = tenantWide();
    w.db.access_grant_revocations.rows.push({
      id: 'fact-1',
      tenant_id: TENANT,
      grant_id: duty.id,
    });
    await expect(name(w)).resolves.toMatchObject({ principal_id: PERSON });
  });

  it('a long revoked history of tenant-wide grants does not stop a naming', async () => {
    const { w } = tenantWide({ operations: ['access.grant.read'] });
    for (let index = 0; index < 401; index++) {
      const duty = w.seed({
        scope_kind: 'TENANT',
        organization_id: null,
        role: null,
        principal_id: PERSON,
        operations: [HELD],
      });
      w.db.access_grant_revocations.rows.push({
        id: `fact-${index}`,
        tenant_id: TENANT,
        grant_id: duty.id,
      });
    }
    await expect(name(w)).resolves.toMatchObject({ principal_id: PERSON });
  });

  it('finds a live duty behind a long revoked history', async () => {
    const { w } = tenantWide({ id: 'z-live' });
    for (let index = 0; index < 201; index++) {
      const id = `a-${String(index).padStart(3, '0')}`;
      w.seed({
        id,
        scope_kind: 'TENANT',
        organization_id: null,
        role: null,
        principal_id: PERSON,
        operations: ['access.grant.read'],
      });
      w.db.access_grant_revocations.rows.push({
        id: `fact-${index}`,
        tenant_id: TENANT,
        grant_id: id,
      });
    }
    await expect(name(w)).rejects.toMatchObject({
      code: ErrorCode.ACCESS_GRANT_DUTY_CONFLICT,
    });
  });

  it('refuses when the tenant-wide read is past its cap', async () => {
    const { w } = tenantWide({ operations: ['access.grant.read'] });
    for (let index = 0; index < 201; index++)
      w.seed({
        scope_kind: 'TENANT',
        organization_id: null,
        role: null,
        principal_id: PERSON,
        operations: [`duty-${index}`],
      });
    await expect(name(w)).rejects.toMatchObject({
      response: { code: 'APPROVER_LOOKUP_INCOMPLETE' },
    });
  });

  it('refuses when there are more recorded pairs than one read can hold', async () => {
    const w = holder();
    for (let index = 0; index < 201; index++)
      w.db.access_duty_conflicts.rows.push({
        operation_a: `a-${index}`,
        operation_b: `b-${index}`,
        tenant_id: TENANT,
        organization_id: null,
      });
    await expect(
      new ApproverGrantsService(w.prisma).issue(actor(), input()),
    ).rejects.toMatchObject({
      response: { code: 'APPROVER_LOOKUP_INCOMPLETE' },
    });
  });
});
