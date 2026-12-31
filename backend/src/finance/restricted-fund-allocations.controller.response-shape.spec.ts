// Unit boundary: transaction admission is exercised by the HTTP specs.
jest.mock('./restricted-fund-write.helper', () => ({
  checkFundWrite: jest.fn(),
}));
import { Prisma } from '@prisma/client';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { requestDigest } from '../alumni/alumni-onboarding-events-contribution.helper';
import {
  fakePrisma,
  modelRow,
  uuid,
} from '../assets/asset-response-shape.spec-helper';
import {
  allocateToRestrictedFund,
  correctFundAllocation,
} from './restricted-fund-allocation.helper';
import { RestrictedFundAllocationsController } from './restricted-fund-allocations.controller';

/** INV-CONTRACT-023: allocation and correction publish the `project` view of the stored row. */
const TENANT = uuid(1);
const SCHOOL = uuid(2);
const SETTLEMENT = uuid(3);
const FAMILY = uuid(4);
const FUND = uuid(5);
const scope = { tenant_id: TENANT, organization_id: SCHOOL };
const actor = {
  tenantId: TENANT,
  organizationId: SCHOOL,
  userId: uuid(6),
  capabilities: new Set(['finance.fund.allocate', 'finance.fund.correct']),
};

function deps() {
  const prisma = fakePrisma();
  prisma.$queryRaw.mockResolvedValue([{ id: SETTLEMENT }]);
  prisma.payments.findFirst.mockResolvedValue({
    amount: new Prisma.Decimal('10000.00'),
    currency: 'KES',
    status: 'completed',
  });
  prisma.alumni_contribution_families.findFirst.mockResolvedValue({
    id: FAMILY,
  });
  prisma.alumni_fund_allocations.aggregate.mockResolvedValue({
    _sum: { amount_minor: null },
  });
  prisma.restricted_funds.findFirst.mockResolvedValue({
    id: FUND,
    status: 'ACTIVE',
    currency: 'KES',
    purpose_ref: 'bursaries',
    version: 1,
  });
  const audit = { logAwait: jest.fn().mockResolvedValue(undefined) };
  return { prisma, deps: { prisma, audit } as never };
}

const check = (handler: string, value: unknown) =>
  expect(
    routeResponseMismatches(
      RestrictedFundAllocationsController,
      handler,
      value,
    ),
  ).toEqual([]);

describe('INV-CONTRACT-023 restricted-fund allocation responses match their published DTO', () => {
  it('allocate: first write and replay', async () => {
    const { prisma, deps: d } = deps();
    const body = {
      intent_id: uuid(7),
      settlement_id: SETTLEMENT,
      contribution_family_id: FAMILY,
      fund_id: FUND,
      fund_version: '1',
      purpose_ref: 'bursaries',
      currency: 'KES',
      amount_minor: '600000',
    };
    const first = await allocateToRestrictedFund(d, actor as never, body);
    expect(first.corrects_id).toBeNull();
    prisma.alumni_fund_allocations.findFirst.mockResolvedValueOnce(
      modelRow('alumni_fund_allocations', {
        ...scope,
        id: first.id,
        settlement_id: SETTLEMENT,
        fund_id: FUND,
        amount_minor: 600000n,
        created_by: actor.userId,
        request_digest: requestDigest(body),
      }),
    );
    const replay = await allocateToRestrictedFund(d, actor as never, body);
    expect(replay.id).toBe(first.id);
    check('allocate', first);
    check('allocate', replay);
  });

  it('correct: first write and replay', async () => {
    const { prisma, deps: d } = deps();
    const original = modelRow('alumni_fund_allocations', {
      ...scope,
      id: uuid(8),
      settlement_id: SETTLEMENT,
      contribution_family_id: FAMILY,
      fund_id: FUND,
      currency: 'KES',
      amount_minor: 600000n,
      corrects_id: null,
    });
    const body = {
      intent_id: uuid(9),
      delta_minor: '-1000',
      reason: 'Keyed in the wrong amount',
    };
    prisma.alumni_fund_allocations.findFirst
      .mockResolvedValueOnce(original)
      .mockResolvedValueOnce(null);
    const first = await correctFundAllocation(d, actor as never, uuid(8), body);
    expect(first.corrects_id).toBe(uuid(8));
    prisma.alumni_fund_allocations.findFirst
      .mockResolvedValueOnce(original)
      .mockResolvedValueOnce(
        modelRow('alumni_fund_allocations', {
          ...scope,
          id: first.id,
          fund_id: FUND,
          amount_minor: -1000n,
          corrects_id: uuid(8),
          reason: body.reason,
          created_by: actor.userId,
          request_digest: requestDigest({ allocationId: uuid(8), ...body }),
        }),
      );
    const replay = await correctFundAllocation(
      d,
      actor as never,
      uuid(8),
      body,
    );
    expect(replay.id).toBe(first.id);
    check('correct', first);
    check('correct', replay);
  });
});
