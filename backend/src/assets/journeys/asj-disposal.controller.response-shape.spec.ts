import { routeResponseMismatches } from '../../common/testing/response-shape.spec-helper';
import { AssetJourneyDisposalController } from './asj-disposal.controller';
import { AssetJourneyDisposalService } from './asj-disposal.service';
import { AssetJourneyDisposalCorrectionsService } from './asj-disposal-corrections.service';
import {
  fakePrisma,
  modelRow,
  uuid,
} from '../asset-response-shape.spec-helper';

jest.mock('./asj-context.helper', () => ({
  ...jest.requireActual<object>('./asj-context.helper'),
  resolveJourneyScope: jest.fn(),
}));

import { resolveJourneyScope } from './asj-context.helper';

/** INV-CONTRACT-023: each disposal-chain route publishes the row its service writes or replays. */
const TENANT = uuid(1);
const SCHOOL = uuid(2);
const ACTOR = uuid(3);
const REQUESTER = uuid(4);
const ASSET = uuid(5);
const DISPOSAL = uuid(6);
const where = { tenant_id: TENANT, organization_id: SCHOOL };
const disposal = (state: string, method = 'DONATION') =>
  modelRow('asset_disposals', {
    ...where,
    id: DISPOSAL,
    asset_id: ASSET,
    method,
    state,
    requested_by: REQUESTER,
    base_custody_version: 2,
  });

const check = (handler: string, value: unknown) =>
  expect(
    routeResponseMismatches(AssetJourneyDisposalController, handler, value),
  ).toEqual([]);

beforeEach(() => {
  jest.mocked(resolveJourneyScope).mockResolvedValue({
    tenantId: TENANT,
    organizationId: SCHOOL,
    actorId: ACTOR,
  });
});

describe('INV-CONTRACT-023 asset disposal responses match their published DTOs', () => {
  it('request: first write and replay', async () => {
    const prisma = fakePrisma();
    prisma.assets.findFirst.mockResolvedValue({
      custody_version: 2,
      status: 'in_use',
    });
    const svc = new AssetJourneyDisposalService(prisma as never);
    const body = {
      organizationId: SCHOOL,
      intent_id: uuid(7),
      assetId: ASSET,
      method: 'DONATION' as const,
      reason: 'Replaced desks',
      review: { valuation: true, data: true, safety: true },
      baseCustodyVersion: 2,
    };
    const first = await svc.request(ACTOR, body);
    prisma.asset_disposals.findFirst.mockResolvedValueOnce(first);
    const replay = await svc.request(ACTOR, body);
    expect(replay).toEqual(first);
    check('request', first);
    check('request', replay);
  });

  it('approve: first decision and replay', async () => {
    const prisma = fakePrisma();
    prisma.asset_disposals.findFirst.mockResolvedValue(disposal('REVIEWED'));
    const svc = new AssetJourneyDisposalService(prisma as never);
    const body = {
      organizationId: SCHOOL,
      intent_id: uuid(8),
      decision: 'APPROVE' as const,
    };
    const first = await svc.approve(ACTOR, DISPOSAL, body);
    prisma.asset_disposal_approvals.findFirst.mockResolvedValueOnce(first);
    const replay = await svc.approve(ACTOR, DISPOSAL, body);
    expect(replay).toEqual(first);
    check('approve', first);
    check('approve', replay);
  });

  it.each([
    [
      'a sale with proceeds',
      'SALE',
      { proceedsAmount: '400.00', proceedsCurrency: 'KES' },
    ],
    ['a donation without proceeds', 'DONATION', {}],
  ] as const)(
    'complete (%s): first write and replay',
    async (_l, method, extra) => {
      const prisma = fakePrisma();
      prisma.asset_disposals.findFirst.mockResolvedValue(
        disposal('APPROVED', method),
      );
      prisma.assets.findFirst.mockResolvedValue({ asset_category_id: uuid(9) });
      prisma.asset_class_activation_inputs.findFirst.mockResolvedValue(
        modelRow('asset_class_activation_inputs', { ...where }),
      );
      const svc = new AssetJourneyDisposalService(prisma as never);
      const body = {
        organizationId: SCHOOL,
        intent_id: uuid(10),
        evidenceKind: method,
        evidenceRef: 'EVID-1',
        accountingRef: 'GL-1',
        ...extra,
      };
      const first = await svc.complete(ACTOR, DISPOSAL, body);
      prisma.asset_disposal_evidence.findFirst.mockResolvedValueOnce(first);
      const replay = await svc.complete(ACTOR, DISPOSAL, body);
      expect(replay).toEqual(first);
      check('complete', first);
      check('complete', replay);
    },
  );

  it('reverse: first reversal and replay', async () => {
    const prisma = fakePrisma();
    prisma.asset_disposals.findFirst.mockResolvedValue(disposal('DISPOSED'));
    const svc = new AssetJourneyDisposalCorrectionsService(prisma as never);
    const body = {
      organizationId: SCHOOL,
      intent_id: uuid(11),
      custodyRecoverable: true,
      custodyVerificationRef: 'VERIFY-1',
      accountingRef: 'GL-2',
      reason: 'Donation returned',
    };
    const first = await svc.reverse(ACTOR, DISPOSAL, body);
    prisma.asset_disposal_corrections.findFirst.mockResolvedValueOnce(first);
    const replay = await svc.reverse(ACTOR, DISPOSAL, body);
    expect(replay).toEqual(first);
    check('reverse', first);
    check('reverse', replay);
  });

  it.each([
    ['a value correction', { valueAmount: '120.50', valueCurrency: 'KES' }],
    ['a classification correction', { classification: 'TRANSFER' as const }],
  ])('correct (%s): first write and replay', async (_l, extra) => {
    const prisma = fakePrisma();
    prisma.asset_disposals.findFirst.mockResolvedValue(disposal('DISPOSED'));
    const svc = new AssetJourneyDisposalCorrectionsService(prisma as never);
    const body = {
      organizationId: SCHOOL,
      intent_id: uuid(12),
      accountingRef: 'GL-3',
      reason: 'Valuation restated',
      ...extra,
    };
    const first = await svc.correct(ACTOR, DISPOSAL, body);
    prisma.asset_disposal_corrections.findFirst.mockResolvedValueOnce(first);
    const replay = await svc.correct(ACTOR, DISPOSAL, body);
    expect(replay).toEqual(first);
    check('correct', first);
    check('correct', replay);
  });
});
