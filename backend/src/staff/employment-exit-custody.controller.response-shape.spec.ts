import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { SCOPE } from './employment-case-shape.spec-helper';
import { EmploymentExitCustodyController } from './employment-exit-custody.controller';
import { EmploymentExitCustodyService } from './employment-exit-custody.service';
import {
  ACTOR,
  ORG,
  StaffMemoryDb,
  TENANT,
  rowId,
  seedStaff,
} from './staff-memory-prisma.spec-helper';

/** INV-CONTRACT-023: custody items are returned as stored rows, one by one or listed. */
describe('INV-CONTRACT-023 employment exit custody responses match their published DTOs', () => {
  function world() {
    const db = new StaffMemoryDb();
    const staff = seedStaff(db);
    const exit = db.seed('employment_transitions', {
      tenant_id: TENANT,
      organization_id: ORG,
      staff_id: staff.id,
      transition_type: 'resignation',
      effective_date: new Date('2026-01-31T00:00:00.000Z'),
    });
    const service = new EmploymentExitCustodyService(db.client());
    const open = (intent: string, evidence_ref?: string) =>
      service.open(
        staff.id as string,
        exit.id as string,
        TENANT,
        SCOPE,
        { intent_id: intent, item_kind: 'asset_return', evidence_ref },
        ACTOR,
      );
    return { staff, exit, service, open };
  }

  it('openItem: with and without evidence, and a replay', async () => {
    const { open } = world();
    const intent = rowId();
    const first = await open(intent);
    const replay = await open(intent);
    const withEvidence = await open(rowId(), 'evidence-1');
    expect(first.evidence_ref).toBeNull();
    for (const body of [first, replay, withEvidence]) {
      expect(
        routeResponseMismatches(
          EmploymentExitCustodyController,
          'openItem',
          body,
        ),
      ).toEqual([]);
    }
  });

  it('completeItem: completion and the already-done repeat', async () => {
    const { service, open } = world();
    const item = await open(rowId());
    const done = await service.complete(item.id, TENANT, SCOPE, ACTOR);
    const again = await service.complete(item.id, TENANT, SCOPE, ACTOR);
    expect(again.completed_at).not.toBeNull();
    for (const body of [done, again]) {
      expect(
        routeResponseMismatches(
          EmploymentExitCustodyController,
          'completeItem',
          body,
        ),
      ).toEqual([]);
    }
  });

  it('listItems: a page of items and an empty page', async () => {
    const { staff, exit, service, open } = world();
    await open(rowId());
    await open(rowId(), 'evidence-2');
    const list = (offset: number) =>
      service.list(staff.id as string, exit.id as string, TENANT, SCOPE, {
        offset,
      });
    const page = await list(0);
    const empty = await list(5);
    expect(page.items).toHaveLength(2);
    expect(empty.items).toEqual([]);
    for (const body of [page, empty]) {
      expect(
        routeResponseMismatches(
          EmploymentExitCustodyController,
          'listItems',
          body,
        ),
      ).toEqual([]);
    }
  });
});
