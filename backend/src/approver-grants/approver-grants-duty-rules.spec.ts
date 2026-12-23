import { Logger } from '@nestjs/common';
import * as grantStore from '../auth/principal-grant.store';
import { ErrorCode } from '../common/errors/error-codes';
import { approverOperation } from './approver-families';
import { ApproverGrantsService } from './approver-grants.service';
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
