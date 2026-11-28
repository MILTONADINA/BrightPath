import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { SCOPE, caseWorld } from './employment-case-shape.spec-helper';
import { EmploymentComplaintCaseController } from './employment-complaint-case.controller';
import { EmploymentComplaintCaseService } from './employment-complaint-case.service';
import { ACTOR, TENANT, rowId } from './staff-memory-prisma.spec-helper';

/** INV-CONTRACT-023: routing returns the stored event and the fixed notices. */
describe('INV-CONTRACT-023 employment complaint routing matches its published DTO', () => {
  it('route: first write and replay', async () => {
    const { db, complaint, investigator } = caseWorld('investigator');
    const service = new EmploymentComplaintCaseService(db.client());
    const dto = {
      intent_id: rowId(),
      reviewer_staff_id: investigator.id as string,
    };
    const route = () =>
      service.route(complaint.id as string, TENANT, SCOPE, dto, ACTOR);
    const first = await route();
    const replay = await route();
    expect(replay.event.id).toBe(first.event.id);
    for (const body of [first, replay]) {
      expect(
        routeResponseMismatches(
          EmploymentComplaintCaseController,
          'route',
          body,
        ),
      ).toEqual([]);
    }
  });
});
