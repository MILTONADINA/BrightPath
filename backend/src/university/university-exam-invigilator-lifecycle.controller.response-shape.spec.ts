import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityExamInvigilatorAcknowledgmentService } from './university-exam-invigilator-acknowledgment.service';
import { UniversityExamInvigilatorLifecycleController } from './university-exam-invigilator-lifecycle.controller';
import { UniversityExamInvigilatorLifecycleService } from './university-exam-invigilator-lifecycle.service';
import { UniversityExamInvigilatorPolicyService } from './university-exam-invigilator-policy.service';
import {
  NULLABILITY_MODES,
  examShapeWorld,
  idOf,
  shapeUuid,
} from './university-exam-shape.spec-helper';

/**
 * INV-CONTRACT-023: policy, acknowledgment, transition and correction publish
 * their stored rows. `replace` is not typed here: its first write returns
 * `{ replaced, replacement }` while its replay returns the transition row, so
 * no single DTO describes it (reported, not changed).
 */
describe('INV-CONTRACT-023 university exam invigilator responses match their published DTOs', () => {
  describe.each(NULLABILITY_MODES)('%s', (_mode, nulls) => {
    const check = (handler: string, body: unknown) =>
      expect(
        routeResponseMismatches(
          UniversityExamInvigilatorLifecycleController,
          handler,
          body,
        ),
      ).toEqual([]);

    it('setPolicy and recordAcknowledgment: first write and replay', async () => {
      const w = examShapeWorld(nulls);
      const tenant_id = w.context.tenantId;
      const policies = new UniversityExamInvigilatorPolicyService(w.prisma);
      const policyDto = {
        acknowledgment_required: true,
        reason: ' Board decision ',
        intent_id: shapeUuid(),
      };
      check('setPolicy', await policies.setPolicy(w.context, policyDto));
      check('setPolicy', await policies.setPolicy(w.context, policyDto));

      const acknowledgments =
        new UniversityExamInvigilatorAcknowledgmentService(w.prisma);
      const slot = w.seed('university_exam_timetable', { tenant_id });
      const staff = w.seed('staff', {
        tenant_id,
        deleted_at: null,
        employment_status: 'active',
        contract_end_date: null,
      });
      const ackDto = {
        tertiary_exam_timetable_id: slot.id,
        staff_id: staff.id,
        intent_id: shapeUuid(),
      };
      check(
        'recordAcknowledgment',
        await acknowledgments.record(w.context, ackDto),
      );
      check(
        'recordAcknowledgment',
        await acknowledgments.record(w.context, ackDto),
      );
    });

    it('transition and correct: first write and replay', async () => {
      const w = examShapeWorld(nulls);
      const service = new UniversityExamInvigilatorLifecycleService(w.prisma);
      const invigilator = w.seed('university_exam_invigilators', {
        tenant_id: w.context.tenantId,
        lifecycle_status: 'assigned',
        lifecycle_version: 1,
      });
      const transitionDto = {
        expected_version: 1,
        to_status: 'confirmed' as const,
        reason: ' Confirmed by phone ',
        intent_id: shapeUuid(),
      };
      const moved = await service.transition(
        w.context,
        invigilator.id,
        transitionDto,
      );
      check('transition', moved);
      check(
        'transition',
        await service.transition(w.context, invigilator.id, transitionDto),
      );

      const correctDto = {
        expected_version: 2,
        corrects_transition_id: idOf(moved),
        reason: ' Confirmed in error ',
        intent_id: shapeUuid(),
      };
      check(
        'correct',
        await service.correct(w.context, invigilator.id, correctDto),
      );
      check(
        'correct',
        await service.correct(w.context, invigilator.id, correctDto),
      );
    });
  });
});
