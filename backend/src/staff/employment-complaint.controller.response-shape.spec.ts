import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { SCOPE } from './employment-case-shape.spec-helper';
import { EmploymentComplaintController } from './employment-complaint.controller';
import { EmploymentComplaintService } from './employment-complaint.service';
import {
  ACTOR,
  ORG,
  StaffMemoryDb,
  TENANT,
  rowId,
  seedStaff,
} from './staff-memory-prisma.spec-helper';

/** INV-CONTRACT-023: intake returns the stored row; the list returns the minimum view. */
describe('INV-CONTRACT-023 employment complaint responses match their published DTOs', () => {
  it('submit: first write and replay', async () => {
    const db = new StaffMemoryDb();
    seedStaff(db, { user_id: ACTOR });
    const service = new EmploymentComplaintService(db.client());
    const dto = {
      intent_id: rowId(),
      category: 'workplace_grievance' as const,
      allegation_ref: 'allegation-ref-1',
    };
    const first = await service.submit(TENANT, dto, ACTOR);
    const replay = await service.submit(TENANT, dto, ACTOR);
    expect(replay.id).toBe(first.id);
    for (const body of [first, replay]) {
      expect(
        routeResponseMismatches(EmploymentComplaintController, 'submit', body),
      ).toEqual([]);
    }
  });

  it('listForSupervisor: a page of cases and an empty page', async () => {
    const db = new StaffMemoryDb();
    for (let i = 0; i < 2; i += 1) {
      db.seed('employment_complaints', {
        tenant_id: TENANT,
        organization_id: ORG,
      });
    }
    const service = new EmploymentComplaintService(db.client());
    const page = await service.listForSupervisor(TENANT, SCOPE, {});
    const empty = await service.listForSupervisor(
      TENANT,
      { tenantWide: false, organizationIds: [] },
      {},
    );
    expect(page.items).toHaveLength(2);
    expect(empty.items).toEqual([]);
    for (const body of [page, empty]) {
      expect(
        routeResponseMismatches(
          EmploymentComplaintController,
          'listForSupervisor',
          body,
        ),
      ).toEqual([]);
    }
  });
});
