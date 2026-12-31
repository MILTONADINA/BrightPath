// API-PAGE-AC-002, health records: the clinical list reads resolve a caller
// cursor inside the learner's own tenant and school. The Prisma double is
// wrapped as PrismaService wraps itself; no database.
import { BadRequestException } from '@nestjs/common';
import { applyCallerCursorScope } from '../common/keyset-cursor-scope.helper';
import { fakeTable } from '../common/testing/scoped-cursor-fake.spec-helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  encodeClinicalCursor,
  listClinicalEncounters,
  listClinicalMedicationOrders,
} from './clinical.helper';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const LEARNER = '33333333-3333-4333-8333-333333333333';
const OWN_1 = 'aaaaaaaa-0000-4000-8000-000000000001';
const OWN_2 = 'aaaaaaaa-0000-4000-8000-000000000002';
const OWN_3 = 'aaaaaaaa-0000-4000-8000-000000000003';
const FOREIGN = 'bbbbbbbb-0000-4000-8000-000000000001';
const UNKNOWN = '99999999-9999-4999-8999-999999999999';

const at = (day: number) => new Date(Date.UTC(2026, 10, day));

const record = (id: string, tenant: string, day: number) => ({
  id,
  tenant_id: tenant,
  organization_id: SCHOOL,
  student_id: LEARNER,
  learner_id: LEARNER,
  deleted_at: null,
  restricted_at: null,
  version_no: 1,
  order_group_id: id,
  visit_date: at(day),
  visit_time: at(day),
  complaint: 'complaint',
  attended_by: 'nurse',
  status: 'observation',
  return_to_class: true,
  created_at: at(day),
  updated_at: at(day),
});

// The foreign row sorts between the two newest own rows.
const rows = () => [
  record(OWN_1, TENANT, 9),
  record(FOREIGN, 'tenant-b', 8),
  record(OWN_2, TENANT, 7),
  record(OWN_3, TENANT, 5),
];

function setup(): PrismaService {
  const tables = {
    students: {
      findFirst: async () => ({ id: LEARNER, organization_id: SCHOOL }),
    },
    clinic_visits: fakeTable(rows()),
    clinical_medication_orders: fakeTable(rows()),
    clinic_visit_items: fakeTable([]),
    audit_logs: { create: async () => ({}) },
  };
  return applyCallerCursorScope({
    ...tables,
    $transaction: async (run: (tx: typeof tables) => Promise<unknown>) =>
      run(tables),
  }) as never;
}

const purposes = {
  readGrant: async () => ({ clinicalContentRead: false }),
};

const ctx = {
  tenantId: TENANT,
  actorId: 'actor',
  scope: { tenantWide: false, organizationIds: [SCHOOL] },
};

describe.each([
  ['encounters', listClinicalEncounters],
  ['medication orders', listClinicalMedicationOrders],
])('API-PAGE-AC-002 clinical %s', (_name, list) => {
  const page = async (cursor: string) => {
    const result = await list(setup(), purposes, ctx, {
      learner_id: LEARNER,
      purpose: 'care',
      limit: 5,
      cursor: encodeClinicalCursor(cursor),
    });
    return {
      ids: result.data.map((row) => row.id),
      next: result.next_cursor,
    };
  };

  it('answers a foreign-tenant id exactly as an unknown id', async () => {
    // Refused, not answered empty: empty would read as the end of the list.
    const refused = new BadRequestException('Invalid pagination cursor');
    await expect(page(FOREIGN)).rejects.toThrow(refused);
    await expect(page(UNKNOWN)).rejects.toThrow(refused);
  });

  it('still positions a page at an id of the learner', async () => {
    expect(await page(OWN_2)).toEqual({ ids: [OWN_3], next: null });
  });
});
