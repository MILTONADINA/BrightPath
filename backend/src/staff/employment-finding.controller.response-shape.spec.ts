import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { SCOPE, caseWorld } from './employment-case-shape.spec-helper';
import { EmploymentFindingController } from './employment-finding.controller';
import { EmploymentFindingService } from './employment-finding.service';
import { ACTOR, TENANT, rowId } from './staff-memory-prisma.spec-helper';

/** INV-CONTRACT-023: a finding (and its correction) returns the stored row. */
describe('INV-CONTRACT-023 employment finding matches its published DTO', () => {
  it('record: without a case, its replay, and a case-linked correction', async () => {
    const { db, complaint, subject } = caseWorld('finding_officer');
    const service = new EmploymentFindingService(db.client());
    const base = {
      outcome: 'upheld' as const,
      evidence_version_ref: 'evidence-v1',
      notice_ref: 'notice-1',
    };
    const dto = { ...base, intent_id: rowId() };
    const record = (body: typeof dto & Record<string, unknown>) =>
      service.record(subject.id as string, TENANT, SCOPE, body, ACTOR);
    const first = await record(dto);
    const replay = await record(dto);
    const correction = await record({
      ...base,
      intent_id: rowId(),
      complaint_id: complaint.id as string,
      supersedes_finding_id: first.id,
    });
    expect(first.complaint_id).toBeNull();
    expect(correction.supersedes_finding_id).toBe(first.id);
    for (const body of [first, replay, correction]) {
      expect(
        routeResponseMismatches(EmploymentFindingController, 'record', body),
      ).toEqual([]);
    }
  });
});
