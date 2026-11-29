import { Prisma } from '@prisma/client';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { ClinicalEncounterCorrectionService } from './clinical-encounter-correction.service';
import { ClinicalEncountersController } from './clinical-encounters.controller';
import { CorrectClinicalEncounterDto } from './dto/correct-clinical-encounter.dto';

/**
 * INV-CONTRACT-023: the correction route publishes `clinicVisitResponse` of the
 * whole `clinic_visits` row plus `replayed`, for a row with every nullable
 * column filled and one with every nullable column empty.
 */
const SCHOOL = '11111111-1111-4111-8111-111111111111';
const ENCOUNTER = '22222222-2222-4222-8222-222222222222';
const INTENT = '33333333-3333-4333-8333-333333333333';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

/** Every column of `clinic_visits` (prisma/schema.prisma). */
const visit = (over: Record<string, unknown> = {}) => ({
  id: ENCOUNTER,
  tenant_id: '44444444-4444-4444-8444-444444444444',
  student_id: '55555555-5555-4555-8555-555555555555',
  organization_id: SCHOOL,
  version_no: 1,
  visit_date: new Date('2026-06-04T00:00:00.000Z'),
  visit_time: new Date('1970-01-01T14:30:00.000Z'),
  complaint: 'Headache',
  diagnosis: 'Suspected migraine',
  treatment: 'Rest',
  prescription: null,
  temperature: new Prisma.Decimal('37.2'),
  blood_pressure: '110/70',
  weight: new Prisma.Decimal('41.50'),
  referred_to: 'District clinic',
  return_to_class: true,
  attended_by: '66666666-6666-4666-8666-666666666666',
  notes: 'Observed for 20 minutes',
  status: 'observation',
  deleted_at: null,
  created_at: new Date('2026-06-04T10:00:00.000Z'),
  updated_at: new Date('2026-06-04T10:00:00.000Z'),
  consent_policy_version_id: '77777777-7777-4777-8777-777777777777',
  ...over,
});

const EMPTY = {
  temperature: null,
  blood_pressure: null,
  weight: null,
  referred_to: null,
  return_to_class: null,
  attended_by: null,
  notes: null,
  consent_policy_version_id: null,
};

function world(row: Record<string, unknown>) {
  let version: Record<string, unknown> | null = null;
  const models = {
    clinic_visits: {
      findFirst: jest.fn().mockResolvedValue(row),
      updateManyAndReturn: jest.fn(
        async ({ data }: { data: Record<string, unknown> }) => [
          { ...row, ...data, updated_at: new Date('2026-06-05T08:00:00Z') },
        ],
      ),
    },
    clinic_visit_versions: {
      findFirst: jest.fn(async () => version),
      create: jest.fn(async ({ data }: { data: Record<string, unknown> }) => {
        version = data;
        return data;
      }),
    },
    clinical_consent_policy_versions: {
      findFirst: jest.fn().mockResolvedValue({
        id: '88888888-8888-4888-8888-888888888888',
        version_no: 1,
      }),
    },
    clinic_visit_items: {
      findMany: jest.fn().mockResolvedValue([]),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      create: jest.fn().mockResolvedValue({}),
    },
  };
  const prisma = {
    ...models,
    $transaction: jest.fn((cb: (tx: typeof models) => unknown) => cb(models)),
  };
  return new ClinicalEncounterCorrectionService(
    prisma as never,
    { assentForCorrection: jest.fn().mockResolvedValue(true) },
    { hasEncounterCorrectionAuthority: jest.fn().mockResolvedValue(true) },
  );
}

describe('INV-CONTRACT-023 encounter correction response matches its published DTO', () => {
  it('correct: first write and replay, with filled and empty nullable columns', async () => {
    const dto = Object.assign(new CorrectClinicalEncounterDto(), {
      base_version: 1,
      reason: 'Complaint corrected after review',
      complaint: 'Tension headache',
      intent_id: INTENT,
    });
    const bodies: unknown[] = [];
    for (const row of [visit(), visit(EMPTY)]) {
      const service = world(row);
      bodies.push(
        await service.correct('t-1', 'a-1', SCOPE, ENCOUNTER, dto),
        await service.correct('t-1', 'a-1', SCOPE, ENCOUNTER, dto),
      );
    }
    expect(bodies).toMatchObject([
      { replayed: false, temperature: 37.2, version_no: 2 },
      { replayed: true },
      { replayed: false, temperature: null },
      { replayed: true },
    ]);
    expect(
      bodies.flatMap((body) =>
        routeResponseMismatches(ClinicalEncountersController, 'correct', body),
      ),
    ).toEqual([]);
  });
});
