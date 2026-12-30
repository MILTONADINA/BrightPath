import { RecordMedicationAdministrationDto } from './dto/record-medication-administration.dto';
import { RecordMedicationOrderDto } from './dto/record-medication-order.dto';
import { ClinicalMedicationAdministrationService } from './medication-administration.service';
import { ClinicalMedicationOrderService } from './medication-order.service';

/**
 * Response-shape spec support (INV-CONTRACT-023): the real order and
 * administration services over an in-memory Prisma double that stores rows
 * and answers them by their scalar `where` keys (range filters match nothing
 * stored, so the first dose is never inside the safe interval).
 */
export const SCHOOL = '11111111-1111-4111-8111-111111111111';
export const LEARNER = '22222222-2222-4222-8222-222222222222';
export const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

function delegate(id: string) {
  const rows: Record<string, unknown>[] = [];
  return {
    findFirst: jest.fn(({ where }: { where: Record<string, unknown> }) =>
      Promise.resolve(
        rows.find((row) =>
          Object.entries(where).every(
            ([key, value]) => typeof value === 'object' || row[key] === value,
          ),
        ) ?? null,
      ),
    ),
    create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
      const row = {
        id,
        created_at: new Date('2026-06-01T09:00:00Z'),
        ...data,
      };
      rows.push(row);
      return Promise.resolve(row);
    }),
  };
}

export function medicationWorld() {
  const prisma = {
    students: {
      findFirst: jest
        .fn()
        .mockResolvedValue({ id: LEARNER, organization_id: SCHOOL }),
    },
    clinical_medication_orders: delegate(
      '33333333-3333-4333-8333-333333333333',
    ),
    clinical_medication_administrations: delegate(
      '44444444-4444-4444-8444-444444444444',
    ),
  };
  const orders = new ClinicalMedicationOrderService(prisma as never, {
    prescriberHasAuthority: jest.fn().mockResolvedValue(true),
  });
  const administrations = new ClinicalMedicationAdministrationService(
    prisma as never,
    {
      administrationPolicy: jest.fn().mockResolvedValue({
        canAdminister: true,
        requiredChecks: ['identity'],
        safeIntervalMinutes: 240,
      }),
    },
  );
  return { orders, administrations };
}

export const orderDto = () =>
  Object.assign(new RecordMedicationOrderDto(), {
    learner_id: LEARNER,
    intent_id: '55555555-5555-4555-8555-555555555555',
    medication_ref: 'med-paracetamol',
    dose_instruction_ref: 'dose-statement-7',
    safety_review_ref: 'review-12',
  });

export const administrationDto = () =>
  Object.assign(new RecordMedicationAdministrationDto(), {
    learner_id: LEARNER,
    intent_id: '66666666-6666-4666-8666-666666666666',
    order_version: 1,
    checks: [{ check_code: 'identity', passed: true }],
  });
