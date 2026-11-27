import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { IdentityInvitationRevokeDto } from './identity-invitation.dto';
import {
  IdentityLearnerRelationshipListQueryDto,
  PATCH_RELATIONSHIP_TRANSITIONS,
} from './identity-learner-relationship.dto';
import { CreateRubricCriterionDto } from '../../grades/dto/create-rubric.dto';
import { RecordTranscriptLabelDto } from '../../grades/dto/transcript-label.dto';
import { ApiProviderObservabilityEvidenceQueryDto } from '../../audit/dto/api-provider-observability.dto';
import { FinanceAdjustmentsPrepareApprovalPolicyDto } from '../../finance-adjustments/dto/finance-adjustments-policy.dto';

describe('identity and neighbouring dto transforms', () => {
  it('keeps revoke off the patch transition list and coerces numbers', async () => {
    expect(PATCH_RELATIONSHIP_TRANSITIONS).not.toContain('revoke');
    const revoke = plainToInstance(IdentityInvitationRevokeDto, {
      intent_id: 'idem-test-1',
      expected_version: '3',
    });
    expect(revoke.expected_version).toBe(3);
    const query = plainToInstance(IdentityLearnerRelationshipListQueryDto, {
      limit: '25',
    });
    expect(query.limit).toBe(25);
    const evidence = plainToInstance(ApiProviderObservabilityEvidenceQueryDto, {
      limit: '10',
      after: 'op-1',
    });
    expect(evidence.limit).toBe(10);
    const rubric = plainToInstance(CreateRubricCriterionDto, {
      levels: [{ label: 'A' }],
    });
    expect(rubric.levels[0]).toBeInstanceOf(Object);
    const label = plainToInstance(RecordTranscriptLabelDto, {
      results: [{ course_code: 'M1', state: 'released' }],
    });
    expect(label.results).toHaveLength(1);
    const money = plainToInstance(FinanceAdjustmentsPrepareApprovalPolicyDto, {
      currency: ' kes ',
    });
    expect(money.currency).toBe('KES');
    const raw = plainToInstance(FinanceAdjustmentsPrepareApprovalPolicyDto, {
      currency: 4,
    });
    expect(raw.currency).toBe(4);
    const errors = await validate(revoke);
    expect(errors.some((e) => e.property === 'intent_id')).toBe(true);
  });
});
