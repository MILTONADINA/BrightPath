import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityExamInvigilatorAcknowledgmentService } from './university-exam-invigilator-acknowledgment.service';
import { UniversityExamInvigilatorLifecycleController } from './university-exam-invigilator-lifecycle.controller';
import { UniversityExamInvigilatorLifecycleService } from './university-exam-invigilator-lifecycle.service';
import { UniversityExamInvigilatorPolicyService } from './university-exam-invigilator-policy.service';
import { UniversityExamInvigilatorReplaceService } from './university-exam-invigilator-replace.service';
import {
  NULLABILITY_MODES,
  examShapeWorld,
  idOf,
  shapeUuid,
} from './university-exam-shape.spec-helper';

/**
 * INV-CONTRACT-023: policy, acknowledgment, transition and correction publish
 * their stored rows; `replace` publishes `{ replaced, replacement }`, which its
 * intent replay now rebuilds from the stored rows (same body as the first write).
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

    it('replace: the intent replay answers the first write byte for byte and writes nothing', async () => {
      const w = examShapeWorld(nulls);
      const tenant_id = w.context.tenantId;
      const lifecycle = new UniversityExamInvigilatorLifecycleService(w.prisma);
      const service = new UniversityExamInvigilatorReplaceService(
        w.prisma,
        lifecycle,
      );
      w.seed('university_exam_invigilator_policies', {
        tenant_id,
        acknowledgment_required: false,
      });
      const slot = w.seed('university_exam_timetable', { tenant_id });
      const current = w.seed('university_exam_invigilators', {
        tenant_id,
        tertiary_exam_timetable_id: slot.id,
        lifecycle_status: 'assigned',
        lifecycle_version: 1,
        replaces_invigilator_id: null,
      });
      const staff = w.seed('staff', {
        tenant_id,
        deleted_at: null,
        employment_status: 'active',
        contract_end_date: null,
      });
      const dto = {
        expected_version: 1,
        replacement_staff_id: staff.id,
        reason: ' Original invigilator unwell ',
        intent_id: shapeUuid(),
      };
      const first = await service.replace(w.context, current.id, dto);
      const replay = await service.replace(w.context, current.id, dto);
      expect(JSON.stringify(replay)).toBe(JSON.stringify(first));
      expect(
        w.table('university_exam_invigilator_transitions').rows,
      ).toHaveLength(1);
      expect(w.table('university_exam_invigilators').rows).toHaveLength(2);
      check('replace', first);
      check('replace', replay);
    });

    it('replace: a replay after the replacement assignment moved on still answers the first write (F-4)', async () => {
      const w = examShapeWorld(nulls);
      const tenant_id = w.context.tenantId;
      const lifecycle = new UniversityExamInvigilatorLifecycleService(w.prisma);
      const service = new UniversityExamInvigilatorReplaceService(
        w.prisma,
        lifecycle,
      );
      w.seed('university_exam_invigilator_policies', {
        tenant_id,
        acknowledgment_required: false,
      });
      const slot = w.seed('university_exam_timetable', { tenant_id });
      const current = w.seed('university_exam_invigilators', {
        tenant_id,
        tertiary_exam_timetable_id: slot.id,
        lifecycle_status: 'assigned',
        lifecycle_version: 1,
        replaces_invigilator_id: null,
      });
      const staff = w.seed('staff', {
        tenant_id,
        deleted_at: null,
        employment_status: 'active',
        contract_end_date: null,
      });
      const dto = {
        expected_version: 1,
        replacement_staff_id: staff.id,
        reason: ' Original invigilator unwell ',
        intent_id: shapeUuid(),
      };
      const first = await service.replace(w.context, current.id, dto);
      const answered = JSON.stringify(first);
      // A later, unrelated transition of the replacement assignment.
      await lifecycle.transition(w.context, idOf(first.replacement), {
        expected_version: 1,
        to_status: 'confirmed' as const,
        reason: ' Confirmed by phone ',
        intent_id: shapeUuid(),
      });
      const stored = w
        .table('university_exam_invigilators')
        .rows.find((r) => r.id === idOf(first.replacement));
      expect(stored?.lifecycle_status).toBe('confirmed');
      expect(stored?.lifecycle_version).toBe(2);

      const replay = await service.replace(w.context, current.id, dto);
      expect(JSON.stringify(replay)).toBe(answered);
      expect(
        w.table('university_exam_invigilator_transitions').rows,
      ).toHaveLength(2);
      check('replace', replay);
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
