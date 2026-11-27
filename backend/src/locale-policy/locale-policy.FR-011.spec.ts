import type { PrismaService } from '../prisma/prisma.service';
import { ERASURE_COPY_KINDS } from '../common/graph-locale-policy-policy-helper';
import {
  erasureInventory,
  IMMUTABLE_HISTORY_REFS,
} from './locale-policy-erasure.helper';
import { LocalePolicyErasureExecutorService } from './locale-policy-erasure-executor.service';
import { LocalePolicyErasureService } from './locale-policy-erasure.service';
import {
  actorInSchool,
  CASE,
  mockPrisma,
  openErasureCase,
  SCHOOL,
  TENANT,
} from './locale-policy-fixtures.spec-helper';

/**
 * FR-011 (BP-PRIVACY-RIGHTS-001): correction never mutates immutable money,
 * academic, audit or provider history in place; it appends a linked fact.
 * "Delete all" is not a transition: every case inventories each copy and ends
 * in an auditable completion or lawful-exception record.
 */
describe('FR-011 append-only correction and complete inventory', () => {
  it('[BP-PRIVACY-RIGHTS-001 FR-011] inventories every copy kind plus each immutable history class; never one delete-all item', () => {
    const inventory = erasureInventory();
    for (const kind of ERASURE_COPY_KINDS)
      expect(inventory.some((i) => i.copy_kind === kind)).toBe(true);
    for (const ref of IMMUTABLE_HISTORY_REFS) {
      expect(inventory.find((i) => i.copy_ref === ref)?.immutable).toBe(true);
    }
    expect(inventory.some((i) => /all/i.test(i.copy_ref))).toBe(false);
  });

  it('[BP-PRIVACY-RIGHTS-001 FR-011] excepts immutable history under the retention policy and appends a linked restriction fact', async () => {
    const db = mockPrisma();
    openErasureCase(db);
    const service = new LocalePolicyErasureService(
      db as unknown as PrismaService,
      new LocalePolicyErasureExecutorService(),
    );
    await service.approve(actorInSchool(), CASE, SCHOOL, {
      intent_id: 'intent-approve-1',
    });
    const created = db.privacy_erasure_work_items.create.mock.calls.map(
      (c) => c[0].data,
    );
    const immutable = created.filter((d) =>
      (IMMUTABLE_HISTORY_REFS as readonly string[]).includes(d.copy_ref),
    );
    expect(immutable).toHaveLength(IMMUTABLE_HISTORY_REFS.length);
    for (const item of immutable) {
      expect(item.state).toBe('lawfully_excepted');
      expect(item.exception_ground).toBe('retention:matrix:M-1#retention');
    }
    expect(db.privacy_correction_facts.create).toHaveBeenCalledTimes(
      IMMUTABLE_HISTORY_REFS.length,
    );
    expect(db.privacy_correction_facts.create.mock.calls[0][0].data).toEqual(
      expect.objectContaining({
        fact_kind: 'erasure_restriction',
        case_id: CASE,
        tenant_id: TENANT,
      }),
    );
  });

  it('[BP-PRIVACY-RIGHTS-001 FR-011] never deletes or overwrites a record while planning', async () => {
    const db = mockPrisma();
    openErasureCase(db);
    const service = new LocalePolicyErasureService(
      db as unknown as PrismaService,
      new LocalePolicyErasureExecutorService(),
    );
    await service.approve(actorInSchool(), CASE, SCHOOL, {
      intent_id: 'intent-approve-1',
    });
    const deletes = Object.values(db).filter(
      (m) => typeof m === 'object' && m !== null && 'delete' in m,
    );
    expect(deletes).toHaveLength(0);
    expect(db.students.update).not.toHaveBeenCalled();
  });
});
