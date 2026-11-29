import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { ClinicalEmergencyActionService } from './clinical-emergency-action.service';
import { ClinicalEmergencyController } from './clinical-emergency.controller';
import { RecordEmergencyActionDto } from './dto/record-emergency-action.dto';

/** INV-CONTRACT-023: the emergency-action route publishes what its service returns. */
const SCHOOL = '11111111-1111-4111-8111-111111111111';
const LEARNER = '22222222-2222-4222-8222-222222222222';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

describe('INV-CONTRACT-023 clinical emergency response matches its published DTO', () => {
  it('record: first write and the replay', async () => {
    let stored: Record<string, unknown> | null = null;
    const prisma = {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: LEARNER, organization_id: SCHOOL }),
      },
      clinical_emergency_actions: {
        findFirst: jest.fn(async () => stored),
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          stored = {
            id: '33333333-3333-4333-8333-333333333333',
            review_state: 'review_required',
            created_at: new Date('2026-06-01T09:00:00Z'),
            ...data,
          };
          return stored;
        }),
        updateMany: jest.fn(
          async ({ data }: { data: { dispatch_state: string } }) => {
            if (stored) stored = { ...stored, ...data };
            return { count: 1 };
          },
        ),
      },
    };
    const service = new ClinicalEmergencyActionService(prisma as never, {
      currentWindow: jest.fn().mockResolvedValue({
        windowId: '44444444-4444-4444-8444-444444444444',
      }),
    });
    const dto = Object.assign(new RecordEmergencyActionDto(), {
      learner_id: LEARNER,
      intent_id: '55555555-5555-4555-8555-555555555555',
      reason: 'Fall in playground; manual first aid given',
      disclosure_scope: 'minimum',
    });
    const first = await service.record('t-1', 'a-1', SCOPE, dto);
    const replay = await service.record('t-1', 'a-1', SCOPE, dto);
    expect([first.replayed, replay.replayed]).toEqual([false, true]);
    expect(
      [first, replay].flatMap((body) =>
        routeResponseMismatches(ClinicalEmergencyController, 'record', body),
      ),
    ).toEqual([]);
  });
});
