import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

// BP-BLUEPRINT-0190-001 / FR-001 (features/feature-04-admissions.md). Application,
// offer, decision, reservation and outbox are separate aggregates with their own
// ids; settlement (finance collection) and enrolment stay owned elsewhere. Receiving
// an admissions record must never create an account, guardian link, invoice,
// payment, enrolment or academic decision. These checks read the real Prisma schema
// and the real service sources; the migrations are checked by
// supabase/migrations/tests/admission_aggregates.test.mjs.

const backendRoot = join(__dirname, '..', '..');
const ADMISSION_MODELS = [
  'admission_applications',
  'admission_policy_versions',
  'admission_evidence_requests',
  'admission_reviews',
  'admission_decisions',
  'admission_offers',
  'admission_expiry_policy_versions',
  'admission_corrections',
  'admission_appeals',
  'admission_capacity_versions',
  'admission_capacity_reservations',
  'admission_outbox',
];
const FOREIGN_AGGREGATE_COLUMNS =
  /\b(student_id|enrollment_id|enrolment_id|guardian_id|parent_id|invoice_id|payment_id|account_id|user_account_id|fee_id|academic_decision_id)\b/;
const FOREIGN_DELEGATES =
  /\b(?:tx|prisma|this\.prisma)\.(enrollments|enrolments|students|guardians|parents|invoices|payments|users|user_roles_grants|grades)\b/;

function modelBody(schema: string, name: string): string {
  const start = schema.indexOf(`model ${name} {`);
  expect(start).toBeGreaterThanOrEqual(0);
  return schema.slice(start, schema.indexOf('\n}\n', start));
}

describe('BP-BLUEPRINT-0190-001 admission aggregates (FR-001)', () => {
  const schema = readFileSync(
    join(backendRoot, 'prisma', 'schema.prisma'),
    'utf8',
  );

  it('gives every admission aggregate its own uuid id', () => {
    for (const name of ADMISSION_MODELS) {
      expect(modelBody(schema, name)).toMatch(
        /\n\s+id\s+String\s+@id @default\(dbgenerated\("gen_random_uuid\(\)"\)\) @db\.Uuid/,
      );
    }
  });

  it('holds no column that points at an enrolment, student, guardian, invoice, payment or account', () => {
    for (const name of ADMISSION_MODELS) {
      expect(modelBody(schema, name)).not.toMatch(FOREIGN_AGGREGATE_COLUMNS);
    }
  });

  it('never reads or writes an enrolment, student, guardian, invoice, payment or account table from an admissions service', () => {
    const sources = readdirSync(__dirname).filter(
      (name) => name.endsWith('.ts') && !name.endsWith('.spec.ts'),
    );
    expect(sources.length).toBeGreaterThan(10);
    for (const name of sources) {
      expect(readFileSync(join(__dirname, name), 'utf8')).not.toMatch(
        FOREIGN_DELEGATES,
      );
    }
  });
});
