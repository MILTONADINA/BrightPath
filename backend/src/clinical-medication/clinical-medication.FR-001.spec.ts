import { readdirSync, readFileSync, statSync } from 'fs';
import { join } from 'path';
import { ClinicalMedicationOrderService } from './medication-order.service';
import { ClinicalMedicationAdministrationService } from './medication-administration.service';
import type {
  MedicationAdministrationPolicyPort,
  MedicationPrescriberPort,
} from './clinical-medication.ports';
import { RecordMedicationOrderDto } from './dto/record-medication-order.dto';
import { RecordMedicationAdministrationDto } from './dto/record-medication-administration.dto';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * FR-001 / US-07.1 (BP-CLINICAL-CARE-BOUNDARY-001, -AC-001): medication order and
 * administration are distinct, versioned records. Each path reads and writes only its
 * own table, an administration needs a distinct order record, and no general profile,
 * finance or sync source references the medication tables.
 */

const asPrisma = (value: object) => value as PrismaService;

const TENANT = 'tenant-1';
const SCHOOL = 'school-a';
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };
const LEARNER = 'stu-a';
const ORDER = '22222222-2222-4222-8222-222222222222';
const GROUP = '33333333-3333-4333-8333-333333333333';
const MIGRATION =
  '20261110124104_clinical_medication_orders_administrations.sql';

const SRC = join(__dirname, '..');
const MIGRATION_PATH = join(
  __dirname,
  '../../../supabase/migrations',
  MIGRATION,
);

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = join(dir, name);
    if (statSync(full).isDirectory()) return sourceFiles(full);
    return name.endsWith('.ts') && !name.endsWith('.spec.ts') ? [full] : [];
  });
}

describe('FR-001 / US-07.1 care boundary: medication order and administration', () => {
  it('FR-001 the order path touches only its own table and never clinic visits', async () => {
    // No clinic_visits delegate exists on this mock: any read or write of it would throw.
    const prisma = {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: LEARNER, organization_id: SCHOOL }),
      },
      clinical_medication_orders: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(async ({ data }) => ({ id: ORDER, ...data })),
      },
    };
    const prescribers: MedicationPrescriberPort = {
      prescriberHasAuthority: jest.fn().mockResolvedValue(true),
    };
    const service = new ClinicalMedicationOrderService(
      asPrisma(prisma),
      prescribers,
    );
    const dto = Object.assign(new RecordMedicationOrderDto(), {
      learner_id: LEARNER,
      intent_id: '11111111-1111-4111-8111-111111111111',
      medication_ref: 'med-1',
      dose_instruction_ref: 'dosing-1',
      safety_review_ref: 'review-1',
    });
    await expect(
      service.record(TENANT, 'user-doctor-1', SCOPE, dto),
    ).resolves.toMatchObject({ version_no: 1 });
    expect(prisma.clinical_medication_orders.create).toHaveBeenCalledTimes(1);
  });

  it('FR-001 an administration needs a distinct order record: a nurse visit or unknown id is not an order', async () => {
    const prisma = {
      clinical_medication_orders: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      clinical_medication_administrations: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(),
      },
    };
    const policies: MedicationAdministrationPolicyPort = {
      administrationPolicy: jest.fn().mockResolvedValue({
        canAdminister: true,
        requiredChecks: [],
        safeIntervalMinutes: 60,
      }),
    };
    const service = new ClinicalMedicationAdministrationService(
      asPrisma(prisma),
      policies,
    );
    const dto = Object.assign(new RecordMedicationAdministrationDto(), {
      learner_id: LEARNER,
      intent_id: '44444444-4444-4444-8444-444444444444',
      order_version: 1,
      checks: [],
    });
    // A visit id is not in clinical_medication_orders, so it answers not-found.
    await expect(
      service.record(TENANT, 'user-nurse-1', SCOPE, GROUP, dto),
    ).rejects.toThrow('Medication order not found');
    expect(
      prisma.clinical_medication_administrations.create,
    ).not.toHaveBeenCalled();
    expect(policies.administrationPolicy).not.toHaveBeenCalled();
  });

  // Feature 07 API table: GET /clinical/medication-orders[/{id}] is the
  // purpose-limited clinical READ boundary (52378b656). Those two helpers may
  // read the order table; nothing outside this module may write either table.
  const CLINICAL_READ_BOUNDARY = [
    '/clinic-visits/clinical-detail.helper.ts',
    '/clinic-visits/clinical.helper.ts',
  ];

  it('FR-001 the medication tables are referenced only by the clinical-medication module', () => {
    const offenders = sourceFiles(SRC)
      .filter((file) => !file.includes('/clinical-medication/'))
      .filter((file) => /clinical_medication_/.test(readFileSync(file, 'utf8')))
      .map((file) => file.slice(SRC.length))
      .filter((file) => !CLINICAL_READ_BOUNDARY.includes(file));
    expect(offenders).toEqual([]);
  });

  it('FR-001 the clinical read boundary only reads medication orders and never touches administrations', () => {
    for (const file of CLINICAL_READ_BOUNDARY) {
      const text = readFileSync(SRC + file, 'utf8');
      expect(text).toMatch(/clinical_medication_orders\.find(First|Many)\(/);
      expect(text).not.toMatch(
        /clinical_medication_\w+\.(create|createMany|update|updateMany|upsert|delete|deleteMany)\(/,
      );
      expect(text).not.toMatch(/clinical_medication_administrations/);
      expect(text).not.toMatch(
        /\$(executeRaw|queryRaw)[^;]*clinical_medication_/,
      );
    }
  });

  it('FR-001 the migration stores references only: no dose quantity column, RLS on both tables', () => {
    const sql = readFileSync(MIGRATION_PATH, 'utf8')
      .split('\n')
      .filter((line) => !line.trim().startsWith('--'))
      .join('\n')
      .toLowerCase();
    expect(sql).not.toMatch(/\b(dose_value|dose_mg|dose_amount|quantity)\b/);
    expect(sql).toMatch(
      /alter table public\.clinical_medication_orders enable row level security/,
    );
    expect(sql).toMatch(
      /alter table public\.clinical_medication_administrations enable row level security/,
    );
  });
});
