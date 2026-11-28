import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityExamResultDecisionsService } from './university-exam-result-decisions.service';
import { UniversityExamResultsPublicationController } from './university-exam-results-publication.controller';
import { UniversityExamResultsPublishService } from './university-exam-results-publish.service';
import {
  NULLABILITY_MODES,
  examShapeWorld,
  shapeUuid,
  type ExamShapeWorld,
} from './university-exam-shape.spec-helper';

/** A moderated, board-approved mark of `version` for `registrationId`. */
function approvedMark(
  w: ExamShapeWorld,
  registrationId: string,
  version: number,
) {
  const tenant_id = w.context.tenantId;
  const mark = w.seed('university_exam_mark_entries', {
    tenant_id,
    registration_id: registrationId,
    mark_version: version,
  });
  for (const approval_kind of ['moderation', 'board']) {
    w.seed('university_exam_result_approvals', {
      tenant_id,
      mark_id: mark.id,
      approval_kind,
    });
  }
  return mark;
}

/** INV-CONTRACT-023: publish, correct and decide each publish their stored rows. */
describe('INV-CONTRACT-023 university exam result publication responses match their published DTOs', () => {
  describe.each(NULLABILITY_MODES)('%s', (_mode, nulls) => {
    it('publishMark, correct and recordDecision: first write and replay', async () => {
      const w = examShapeWorld(nulls);
      const publish = new UniversityExamResultsPublishService(w.prisma);
      const decisions = new UniversityExamResultDecisionsService(w.prisma);
      const check = (handler: string, body: unknown) =>
        expect(
          routeResponseMismatches(
            UniversityExamResultsPublicationController,
            handler,
            body,
          ),
        ).toEqual([]);
      w.seed('university_exam_grading_policies', {
        tenant_id: w.context.tenantId,
        policy_version: 1,
        moderation_required: true,
        board_approval_required: true,
        separation_required: true,
      });
      const registrationId = shapeUuid();
      const mark = approvedMark(w, registrationId, 1);

      const publishIntent = shapeUuid();
      const version = await publish.publish(w.context, mark.id, publishIntent);
      check('publishMark', version);
      check(
        'publishMark',
        await publish.publish(w.context, mark.id, publishIntent),
      );

      const corrected = approvedMark(w, registrationId, 2);
      const correctDto = {
        intent_id: shapeUuid(),
        mark_id: corrected.id,
        correction_reason: 'Marking error',
        transcript_source_ref: 'transcript-v2',
        gpa_source_ref: 'gpa-v2',
      };
      const correction = await publish.correct(
        w.context,
        version.id,
        correctDto,
      );
      expect(correction.supersedes_id).toBe(version.id);
      check('correct', correction);
      check(
        'correct',
        await publish.correct(w.context, version.id, correctDto),
      );

      const decisionDto = {
        intent_id: shapeUuid(),
        decision_kind: 'supplementary' as const,
        reason: ' Below pass mark ',
        notice_ref: 'notice-3',
      };
      check(
        'recordDecision',
        await decisions.recordDecision(w.context, correction.id, decisionDto),
      );
      check(
        'recordDecision',
        await decisions.recordDecision(w.context, correction.id, decisionDto),
      );
    });
  });
});
