import { Prisma } from '@prisma/client';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { ClinicalScreeningController } from './clinical-screening.controller';
import { ClinicalScreeningService } from './clinical-screening.service';
import {
  CorrectScreeningObservationDto,
  RecordScreeningObservationDto,
} from './dto/screening-observation.dto';

/** INV-CONTRACT-023: record and correct publish what `toScreeningResult` returns. */
const SCHOOL = '11111111-1111-4111-8111-111111111111';
const LEARNER = '22222222-2222-4222-8222-222222222222';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };
const IDS = [
  '33333333-3333-4333-8333-333333333333',
  '44444444-4444-4444-8444-444444444444',
];

function world(consented: boolean) {
  const rows: Record<string, unknown>[] = [];
  const prisma = {
    students: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: LEARNER, organization_id: SCHOOL }),
    },
    clinical_screening_observations: {
      findFirst: jest.fn(
        async ({ where }: { where: Record<string, unknown> }) =>
          [...rows]
            .reverse()
            .find((row) =>
              Object.entries(where).every(([key, value]) => row[key] === value),
            ) ?? null,
      ),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        const row = {
          ...data,
          id: IDS[rows.length],
          measured_value: new Prisma.Decimal(String(data.measured_value)),
          created_at: new Date('2026-06-01T09:00:00Z'),
        };
        rows.push(row);
        return row;
      }),
    },
  };
  return new ClinicalScreeningService(
    prisma as never,
    {
      hasScreeningConsent: jest
        .fn()
        .mockResolvedValue(
          consented ? { consentReference: 'consent-9' } : null,
        ),
    },
    { approvedUnits: jest.fn().mockResolvedValue(['cm']) },
  );
}

const payload = {
  protocol_id: 'height-v1',
  protocol_version: 1,
  measured_value: 131.5,
  measured_unit: 'cm',
};

describe('INV-CONTRACT-023 screening responses match their published DTOs', () => {
  it('record and correct: first write and replay, recorded and held for review', async () => {
    const recorded: unknown[] = [];
    const corrected: unknown[] = [];
    for (const consented of [true, false]) {
      const service = world(consented);
      const record = Object.assign(new RecordScreeningObservationDto(), {
        learner_id: LEARNER,
        intent_id: '55555555-5555-4555-8555-555555555555',
        ...payload,
      });
      const first = await service.record('t-1', 'a-1', SCOPE, record);
      recorded.push(first, await service.record('t-1', 'a-1', SCOPE, record));
      const correct = Object.assign(new CorrectScreeningObservationDto(), {
        intent_id: '66666666-6666-4666-8666-666666666666',
        base_version_no: 1,
        ...payload,
        measured_value: 132,
      });
      const group = first.observation_group_id;
      corrected.push(
        await service.correct('t-1', 'a-1', SCOPE, group, correct),
        await service.correct('t-1', 'a-1', SCOPE, group, correct),
      );
    }
    expect(recorded).toMatchObject([
      { replayed: false, review_state: 'recorded', review_reason_codes: [] },
      { replayed: true },
      {
        replayed: false,
        review_state: 'review_required',
        review_reason_codes: ['consent_missing'],
      },
      { replayed: true },
    ]);
    expect(corrected).toMatchObject([
      { replayed: false, version_no: 2 },
      { replayed: true },
      { replayed: false, version_no: 2 },
      { replayed: true },
    ]);
    expect([
      ...recorded.flatMap((body) =>
        routeResponseMismatches(ClinicalScreeningController, 'record', body),
      ),
      ...corrected.flatMap((body) =>
        routeResponseMismatches(ClinicalScreeningController, 'correct', body),
      ),
    ]).toEqual([]);
  });
});
