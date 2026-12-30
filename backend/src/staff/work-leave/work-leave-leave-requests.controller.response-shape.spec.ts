import { routeResponseMismatches } from '../../common/testing/response-shape.spec-helper';
import { ORG, TENANT } from '../staff-memory-prisma.spec-helper';
import { readLeaveEvidence } from './work-leave-leave-request.helper';
import { WorkLeaveLeaveRequestsController } from './work-leave-leave-requests.controller';
import {
  SUBJECT_USER,
  shapeActor,
  workLeaveShapeWorld,
} from './work-leave-shape.spec-helper';

/** INV-CONTRACT-023: evidence references of a request, never a URL. */
describe('INV-CONTRACT-023 work-leave leave evidence matches its published DTO', () => {
  it('evidence: a request with references and one without', async () => {
    const { db, deps, staffId } = workLeaveShapeWorld();
    const request = (n: number) =>
      db.seed('leave_requests', {
        tenant_id: TENANT,
        organization_id: ORG,
        staff_id: staffId,
        requester_user_id: SUBJECT_USER,
        intent_id: `intent-${n}`,
      });
    const withEvidence = request(1);
    const without = request(2);
    db.seed('leave_evidence', {
      tenant_id: TENANT,
      organization_id: ORG,
      leave_request_id: withEvidence.id,
      category: 'HEALTH',
      evidence_ref: 'clinic-note-1',
    });
    const read = (id: unknown) =>
      readLeaveEvidence(deps, shapeActor, id as string);
    const listed = await read(withEvidence.id);
    const empty = await read(without.id);
    expect(listed.evidence).toHaveLength(1);
    expect(empty.evidence).toEqual([]);
    for (const body of [listed, empty]) {
      expect(
        routeResponseMismatches(
          WorkLeaveLeaveRequestsController,
          'evidence',
          body,
        ),
      ).toEqual([]);
    }
  });
});
