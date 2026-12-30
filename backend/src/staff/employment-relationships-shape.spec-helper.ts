import { testEncryption } from './payroll/payroll-test-fixture';
import { SCOPE } from './employment-case-shape.spec-helper';
import { EmploymentRelationshipsTermsService } from './employment-relationships-terms.service';
import {
  ACTOR,
  ORG,
  StaffMemoryDb,
  TENANT,
  rowId,
  seedStaff,
} from './staff-memory-prisma.spec-helper';

/** A feature-17 world: one staff member and the terms service over it. */
export function employmentWorld() {
  const db = new StaffMemoryDb();
  const staff = seedStaff(db);
  const terms = new EmploymentRelationshipsTermsService(db.client());
  const create = (intent: string, extra: Record<string, string> = {}) =>
    terms.create(
      TENANT,
      SCOPE,
      {
        intent_id: intent,
        staff_id: staff.id as string,
        organization_id: ORG,
        effective_from: '2026-01-01',
        proof_class: 'paper_held_by_school',
        proof_issuer: 'School office',
        proof_date: '2025-12-15',
        ...extra,
      },
      ACTOR,
    );
  return { db, staff, terms, create, newIntent: rowId };
}

/** The real EncryptionService, keyed for this process when the environment has none. */
export const shapeEncryption = testEncryption;
