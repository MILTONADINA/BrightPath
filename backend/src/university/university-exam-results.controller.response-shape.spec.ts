import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityExamResultMarksService } from './university-exam-result-marks.service';
import { UniversityExamResultsController } from './university-exam-results.controller';
import { UniversityExamResultsService } from './university-exam-results.service';
import {
  NULLABILITY_MODES,
  examShapeWorld,
  shapeUuid,
} from './university-exam-shape.spec-helper';
import { universityTestContext } from './university-test-context.spec-helper';

/** INV-CONTRACT-023: grading policy, mark entry and both approvals publish their stored rows. */
describe('INV-CONTRACT-023 university exam result responses match their published DTOs', () => {
  describe.each(NULLABILITY_MODES)('%s', (_mode, nulls) => {
    it('configurePolicy, enterMark, moderate and boardApprove: first write and replay', async () => {
      const w = examShapeWorld(nulls);
      const results = new UniversityExamResultsService(w.prisma);
      const marks = new UniversityExamResultMarksService(w.prisma);
      const check = (handler: string, body: unknown) =>
        expect(
          routeResponseMismatches(
            UniversityExamResultsController,
            handler,
            body,
          ),
        ).toEqual([]);

      const policyDto = {
        intent_id: shapeUuid(),
        policy_version: 1,
        moderation_required: true,
        board_approval_required: true,
        separation_required: true,
      };
      check(
        'configurePolicy',
        await results.configurePolicy(w.context, policyDto),
      );
      check(
        'configurePolicy',
        await results.configurePolicy(w.context, policyDto),
      );

      const registration = w.seed('university_exam_registrations', {
        tenant_id: w.context.tenantId,
        status: 'approved',
      });
      const grader = universityTestContext(w.context.tenantId, shapeUuid());
      const markDto = {
        intent_id: shapeUuid(),
        registration_id: registration.id,
        mark: '72.5',
        rubric_ref: 'rubric-1',
        examined_version_ref: 'paper-v1',
      };
      const mark = await marks.enterMark(grader, markDto);
      expect(String(mark.mark)).toBe('72.5');
      check('enterMark', mark);
      check('enterMark', await marks.enterMark(grader, markDto));

      const moderationDto = {
        intent_id: shapeUuid(),
        conflict_check: 'clear' as const,
      };
      const moderate = () =>
        results.approveMark(w.context, mark.id, 'moderation', moderationDto);
      check('moderate', await moderate());
      check('moderate', await moderate());

      const board = universityTestContext(w.context.tenantId, shapeUuid());
      const boardDto = {
        intent_id: shapeUuid(),
        conflict_check: 'clear' as const,
      };
      const approve = () =>
        results.approveMark(board, mark.id, 'board', boardDto);
      check('boardApprove', await approve());
      check('boardApprove', await approve());
    });
  });
});
