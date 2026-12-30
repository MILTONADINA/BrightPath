import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { SCOPE, caseWorld } from './employment-case-shape.spec-helper';
import { EmploymentEvidenceService } from './employment-evidence.service';
import { EmploymentInvestigationController } from './employment-investigation.controller';
import { EmploymentInvestigationService } from './employment-investigation.service';
import { ACTOR, ORG, TENANT, rowId } from './staff-memory-prisma.spec-helper';

/** INV-CONTRACT-023: open and evidence return the stored rows. */
describe('INV-CONTRACT-023 employment investigation responses match their published DTOs', () => {
  it('open: first write and replay', async () => {
    const { db, complaint, subject, investigator } = caseWorld('investigator', [
      'routed',
    ]);
    const service = new EmploymentInvestigationService(db.client());
    const dto = {
      intent_id: rowId(),
      subject_staff_id: subject.id as string,
      investigator_staff_id: investigator.id as string,
    };
    const open = () =>
      service.open(complaint.id as string, TENANT, SCOPE, dto, ACTOR);
    const first = await open();
    const replay = await open();
    expect(replay.id).toBe(first.id);
    for (const body of [first, replay]) {
      expect(
        routeResponseMismatches(
          EmploymentInvestigationController,
          'open',
          body,
        ),
      ).toEqual([]);
    }
  });

  it('record: first write and replay', async () => {
    const { db, complaint, subject, investigator } = caseWorld('investigator');
    const investigation = db.seed('employment_investigations', {
      tenant_id: TENANT,
      organization_id: ORG,
      complaint_id: complaint.id,
      staff_id: subject.id,
      investigator_staff_id: investigator.id,
    });
    const service = new EmploymentEvidenceService(db.client());
    const dto = {
      intent_id: rowId(),
      item_kind: 'evidence' as const,
      evidence_version_ref: 'evidence-v1',
      provenance_ref: 'provenance-1',
    };
    const record = () =>
      service.record(investigation.id as string, TENANT, SCOPE, dto, ACTOR);
    const first = await record();
    const replay = await record();
    expect(replay.id).toBe(first.id);
    for (const body of [first, replay]) {
      expect(
        routeResponseMismatches(
          EmploymentInvestigationController,
          'record',
          body,
        ),
      ).toEqual([]);
    }
  });
});
