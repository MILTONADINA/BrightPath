import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { UniversityExamEligibilityController } from './university-exam-eligibility.controller';
import { UniversityExamEligibilityPolicyService } from './university-exam-eligibility-policy.service';
import { UniversityExamEligibilityService } from './university-exam-eligibility.service';
import {
  NULLABILITY_MODES,
  examShapeWorld,
  idOf,
  shapeUuid,
} from './university-exam-shape.spec-helper';

/** INV-CONTRACT-023: eligibility policy, restriction, appeal and evaluation publish what the services return. */
describe('INV-CONTRACT-023 university exam eligibility responses match their published DTOs', () => {
  describe.each(NULLABILITY_MODES)('%s', (_mode, nulls) => {
    function world() {
      const w = examShapeWorld(nulls);
      return {
        w,
        policies: new UniversityExamEligibilityPolicyService(w.prisma),
        eligibility: new UniversityExamEligibilityService(w.prisma),
      };
    }
    const check = (handler: string, body: unknown) =>
      expect(
        routeResponseMismatches(
          UniversityExamEligibilityController,
          handler,
          body,
        ),
      ).toEqual([]);

    it('recordPolicy, recordRestriction and appealRestriction: first write and replay', async () => {
      const { w, policies, eligibility } = world();
      const policyDto = {
        expected_version: 0,
        rule_refs: ['attendance_decision' as const],
        notice_text: 'Attendance below the threshold',
        intent_id: shapeUuid(),
      };
      for (const body of [
        await policies.recordPolicy(w.context, policyDto),
        await policies.recordPolicy(w.context, policyDto),
      ]) {
        check('recordPolicy', body);
      }

      const registration = w.seed('university_exam_registrations', {
        tenant_id: w.context.tenantId,
      });
      const restrictionDto = {
        scope: 'exam_sitting_only' as const,
        notice_text: ' Notice served ',
        approval_ref: ' board-7 ',
        intent_id: shapeUuid(),
      };
      const restriction = await eligibility.recordRestriction(
        w.context,
        registration.id,
        restrictionDto,
      );
      for (const body of [
        restriction,
        await eligibility.recordRestriction(
          w.context,
          registration.id,
          restrictionDto,
        ),
      ]) {
        check('recordRestriction', body);
      }

      const appealDto = {
        appeal_reason: ' Wrong data ',
        intent_id: shapeUuid(),
      };
      const appealed = await eligibility.appealRestriction(
        w.context,
        idOf(restriction),
        appealDto,
      );
      expect(appealed?.restriction_status).toBe('under_appeal');
      for (const body of [
        appealed,
        await eligibility.appealRestriction(
          w.context,
          idOf(restriction),
          appealDto,
        ),
      ]) {
        check('appealRestriction', body);
      }
    });

    it('evaluate: eligible with no restriction and restricted with one', async () => {
      const { w, eligibility } = world();
      const tenant_id = w.context.tenantId;
      w.seed('university_exam_eligibility_policy_versions', {
        tenant_id,
        policy_version: 1,
        rule_refs: ['attendance_decision'],
      });
      const clear = w.seed('university_exam_registrations', { tenant_id });
      const restricted = w.seed('university_exam_registrations', {
        tenant_id,
      });
      w.seed('university_exam_restrictions', {
        tenant_id,
        registration_id: restricted.id,
        restriction_status: 'in_effect',
      });
      const eligible = await eligibility.evaluate(w.context, clear.id);
      const refused = await eligibility.evaluate(w.context, restricted.id);
      expect(eligible.eligibility).toBe('eligible');
      expect(refused.restrictions).toHaveLength(1);
      for (const body of [eligible, refused]) check('evaluate', body);
    });
  });
});
