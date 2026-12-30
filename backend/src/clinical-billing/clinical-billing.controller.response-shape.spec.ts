import { Prisma } from '@prisma/client';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { ClinicalBillingController } from './clinical-billing.controller';
import { ClinicalBillingService } from './clinical-billing.service';
import { CreateClinicalObligationDto } from './dto/clinical-billing.dto';

/** INV-CONTRACT-023: the obligation route publishes what `toObligationResult` returns. */
const SCHOOL = '11111111-1111-4111-8111-111111111111';
const LEARNER = '22222222-2222-4222-8222-222222222222';
const ENCOUNTER = '33333333-3333-4333-8333-333333333333';
const INTENT = '44444444-4444-4444-8444-444444444444';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

describe('INV-CONTRACT-023 clinical obligation response matches its published DTO', () => {
  it('create: first write (dispatch indeterminate) and the replay', async () => {
    let stored: Record<string, unknown> | null = null;
    const prisma = {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: LEARNER, organization_id: SCHOOL }),
      },
      clinic_visits: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: ENCOUNTER, organization_id: SCHOOL }),
      },
      clinical_service_obligations: {
        findFirst: jest.fn(async () => stored),
        create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
          stored = {
            id: '55555555-5555-4555-8555-555555555555',
            obligation_state: 'open',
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
    const service = new ClinicalBillingService(
      prisma as never,
      { isApprovedItem: jest.fn().mockResolvedValue(true) },
      { payerHasAuthority: jest.fn().mockResolvedValue(true) },
    );
    const dto = Object.assign(new CreateClinicalObligationDto(), {
      learner_id: LEARNER,
      encounter_id: ENCOUNTER,
      intent_id: INTENT,
      service_item_ref: 'svc-screening-basic',
      currency_code: 'XOF',
      amount: '1500',
      payer_ref: 'payer-district-3',
    });
    const first = await service.createObligation('t-1', 'a-1', SCOPE, dto);
    const replay = await service.createObligation('t-1', 'a-1', SCOPE, dto);
    expect(stored).toMatchObject({ amount: new Prisma.Decimal('1500') });
    expect([first.replayed, replay.replayed, first.amount]).toEqual([
      false,
      true,
      '1500.00',
    ]);
    expect(
      [first, replay].flatMap((body) =>
        routeResponseMismatches(ClinicalBillingController, 'create', body),
      ),
    ).toEqual([]);
  });
});
