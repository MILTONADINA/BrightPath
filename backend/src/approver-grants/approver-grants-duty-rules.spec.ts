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
