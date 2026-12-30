import { routeResponseMismatches } from '../../common/testing/response-shape.spec-helper';
import { rowId } from '../staff-memory-prisma.spec-helper';
import { draftSchedule } from './work-leave-schedule.helper';
import { changeTerms, recordRelationship } from './work-leave-terms.helper';
import { WorkLeaveTermsController } from './work-leave-terms.controller';
import {
  shapeActor,
  workLeaveShapeWorld,
} from './work-leave-shape.spec-helper';

/** INV-CONTRACT-023: relationships, terms versions and schedule drafts. */
describe('INV-CONTRACT-023 work-leave terms responses match their published DTOs', () => {
  const expectShape = (handler: string, bodies: unknown[]) => {
    for (const body of bodies) {
      expect(
        routeResponseMismatches(WorkLeaveTermsController, handler, body),
      ).toEqual([]);
    }
  };

  it('recordRelationship and changeTerms: each write, a replay and a second version', async () => {
    const { deps, staffId } = workLeaveShapeWorld();
    const relationship = {
      intent_id: rowId(),
      contract_evidence_kind: 'CONTRACT_REFERENCE' as const,
      contract_evidence_ref: 'contract-1',
      starts_on: '2026-01-01',
    };
    const recorded = await recordRelationship(
      deps,
      shapeActor,
      staffId,
      relationship,
    );
    const replay = await recordRelationship(
      deps,
      shapeActor,
      staffId,
      relationship,
    );
    const other = workLeaveShapeWorld();
    const bounded = await recordRelationship(
      other.deps,
      shapeActor,
      other.staffId,
      { ...relationship, ends_on: '2026-12-31' },
    );
    expect(recorded.ends_on).toBeNull();
    expectShape('recordRelationship', [recorded, replay, bounded]);
    const terms = {
      intent_id: rowId(),
      employment_id: recorded.id,
      expected_version: 0,
      effective_from: '2026-02-01',
      schedule_ref: 'schedule-1',
      reason: 'Initial terms',
      notice_requirement: 'NOTICE' as const,
    };
    const first = await changeTerms(deps, shapeActor, staffId, terms);
    const termsReplay = await changeTerms(deps, shapeActor, staffId, terms);
    const second = await changeTerms(deps, shapeActor, staffId, {
      ...terms,
      intent_id: rowId(),
      expected_version: 1,
      effective_from: '2026-03-01',
      corrects_version_id: first.id,
    });
    expect(second.prior_version_id).toBe(first.id);
    expectShape('changeTerms', [first, termsReplay, second]);
  });

  it('draftSchedule: a draft with and without notice, and a replay', async () => {
    const { deps, staffId } = workLeaveShapeWorld();
    const draft = {
      intent_id: rowId(),
      staff_id: staffId,
      expected_version: 0,
      effective_from: '2026-02-01',
      notice_required: false,
      shifts: [{ day_of_week: 1, starts_local: '08:00', ends_local: '16:00' }],
    };
    const first = await draftSchedule(deps, shapeActor, draft);
    const replay = await draftSchedule(deps, shapeActor, draft);
    const noticed = await draftSchedule(deps, shapeActor, {
      ...draft,
      intent_id: rowId(),
      expected_version: 1,
      notice_required: true,
      notice_ref: 'notice-1',
    });
    expect(noticed.notice_ref).toBe('notice-1');
    expectShape('draftSchedule', [first, replay, noticed]);
  });
});
