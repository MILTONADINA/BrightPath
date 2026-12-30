import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { SCOPE } from './employment-case-shape.spec-helper';
import { EmploymentRedundancyController } from './employment-redundancy.controller';
import { EmploymentRedundancyService } from './employment-redundancy.service';
import {
  ACTOR,
  ORG,
  StaffMemoryDb,
  TENANT,
  rowId,
  seedStaff,
} from './staff-memory-prisma.spec-helper';

/** INV-CONTRACT-023: a proposal returns the stored row and the fixed non-effects. */
describe('INV-CONTRACT-023 employment redundancy proposal matches its published DTO', () => {
  it('propose: first write and replay', async () => {
    const db = new StaffMemoryDb();
    const staff = seedStaff(db);
    db.seed('employment_policy_versions', {
      tenant_id: TENANT,
      organization_id: ORG,
      jurisdiction: 'KE',
      policy_kind: 'redundancy_selection',
      effective_from: new Date('2026-01-01T00:00:00.000Z'),
    });
    const service = new EmploymentRedundancyService(db.client());
    const dto = {
      intent_id: rowId(),
      jurisdiction: 'KE',
      consultation_ref: 'consultation-1',
      evidence_version_ref: 'evidence-v1',
      employee_response_ref: 'response-1',
      reasons_ref: 'reasons-1',
      appeal_window_ref: 'appeal-window-1',
    };
    const propose = () =>
      service.propose(staff.id as string, TENANT, SCOPE, dto, ACTOR);
    const first = await propose();
    const replay = await propose();
    expect(replay.proposal.id).toBe(first.proposal.id);
    for (const body of [first, replay]) {
      expect(
        routeResponseMismatches(
          EmploymentRedundancyController,
          'propose',
          body,
        ),
      ).toEqual([]);
    }
  });
});
