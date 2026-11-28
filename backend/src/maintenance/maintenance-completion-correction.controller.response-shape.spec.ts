import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import {
  fakePrisma,
  modelRow,
  uuid,
} from '../assets/asset-response-shape.spec-helper';
import { correctCompletionAtomic } from './maintenance-completion-correction.helper';
import { MaintenanceCompletionCorrectionDto } from './dto/maintenance-completion-correction.dto';
import { MaintenanceCompletionCorrectionController } from './maintenance-completion-correction.controller';

/**
 * INV-CONTRACT-023: the completion-correction route publishes the stored
 * superseding completion row. (Today every caller is refused before this point:
 * `asset.maintenance.completion.correct` has no grant source; the proof drives
 * the helper the service delegates to once a grant exists.)
 */
const TENANT = uuid(1);
const SCHOOL = uuid(2);
const ACCEPTOR = uuid(3);
const PERFORMER = uuid(4);
const REQUEST = uuid(5);
const ORIGINAL = uuid(6);
const ctx = { tenantId: TENANT, leafIds: [SCHOOL] };

describe('INV-CONTRACT-023 maintenance completion-correction response matches its published DTO', () => {
  it.each([
    [
      'with structured detail',
      {
        findingsDetail: {
          parts: [{ part: 'Valve', quantity: '1', unit: 'each' }],
          meterReadings: [],
        },
      },
    ],
    ['without findings', {}],
  ])('correct (%s): first write and replay', async (_l, extra) => {
    const prisma = fakePrisma();
    prisma.profiles.findFirst.mockResolvedValue({ id: PERFORMER });
    prisma.maintenance_requests.findFirst.mockResolvedValue({
      id: REQUEST,
      organization_id: SCHOOL,
      asset_id: null,
      status: 'completed',
    });
    const original = modelRow('maintenance_completions', {
      id: ORIGINAL,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      maintenance_request_id: REQUEST,
      work_order_version: 3,
    });
    prisma.maintenance_completions.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(original)
      .mockResolvedValueOnce(null);
    const body = Object.assign(new MaintenanceCompletionCorrectionDto(), {
      intent_id: uuid(7),
      supersedesCompletionId: ORIGINAL,
      workOrderVersion: 3,
      performerRef: PERFORMER,
      performedAt: '2026-06-15T08:30:00.000Z',
      cost: { amount: '300.00', currency: 'KES' },
      financeRef: 'FIN-2',
      inspectionRef: 'INSP-2',
      inspectionAccepted: true,
      nextDueRule: 'P6M',
      ...extra,
    });
    const first = await correctCompletionAtomic(
      prisma as never,
      ctx,
      REQUEST,
      ACCEPTOR,
      body,
    );
    expect(first.supersedes_completion_id).toBe(ORIGINAL);
    prisma.maintenance_completions.findFirst.mockResolvedValueOnce(first);
    const replay = await correctCompletionAtomic(
      prisma as never,
      ctx,
      REQUEST,
      ACCEPTOR,
      body,
    );
    expect(replay).toEqual(first);
    for (const value of [first, replay]) {
      expect(
        routeResponseMismatches(
          MaintenanceCompletionCorrectionController,
          'correct',
          value,
        ),
      ).toEqual([]);
    }
  });
});
