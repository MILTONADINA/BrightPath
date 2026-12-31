/**
 * BP-ERROR-CONTRACT-001: every refusal code the wave-b branches emit is bound
 * in the one registry, and the security version refusals keep the details a
 * screen needs to act (feature 33 FR-029..FR-032).
 */
import { ForbiddenException, HttpException } from '@nestjs/common';
import { filterException } from '../filters/error-envelope.fixture';
import { versionRefusal } from '../security-content/governed-record.helper';
import { ERROR_REGISTRY, registryEntryFor } from './error-contract.registry';
import { registryProblems } from '../graph-native-offline-journeys-policy-helper';

const EMITTED: Array<[string, number]> = [
  ['SECURITY.VERSION.APPROVER_REQUIRED', 403],
  ['SECURITY.VERSION.SELF_APPROVAL', 403],
  ['SECURITY.VERSION.OPERATOR_REQUIRED', 403],
  ['SECURITY.VERSION.STALE', 409],
  ['SECURITY.VERSION.ALREADY_PUBLISHED', 409],
  ['SECURITY.VERSION.INVALID', 422],
  ['SECURITY.VERSION.WEAKENING_UNACKNOWLEDGED', 409],
  ['SECURITY_LIFECYCLE_INVALID', 400],
  ['SECURITY_LIFECYCLE_STALE_OR_REUSED', 409],
  ['SECURITY_LIFECYCLE_AUTHORITY_NOT_AVAILABLE', 503],
  ['SECURITY_LIFECYCLE_AUTHORITY_REQUIRED', 403],
  ['SECURITY_LIFECYCLE_SELF_DECISION', 403],
  ['SECURITY_LIFECYCLE_APPOINTEE_NOT_NAMED', 403],
  ['SECURITY_ROUND_APPROVER_NOT_AVAILABLE', 503],
  ['SECURITY_ROUND_APPROVER_REQUIRED', 403],
  ['SECURITY_ROUND_APPROVER_NOT_NAMED', 403],
  ['OPERATION_EVIDENCE_PUBLICATION_NOT_AVAILABLE', 503],
  ['OPERATION_EVIDENCE_COLLECTOR_REQUIRED', 403],
  ['OPERATION_EVIDENCE_COLLECTOR_NOT_NAMED', 403],
  ['OPERATION_EVIDENCE_INVALID', 400],
  ['OPERATION_EVIDENCE_ARTIFACT_MISMATCH', 422],
  ['OPERATION_EVIDENCE_STALE_OR_REUSED', 409],
  ['OPERATION_EVIDENCE_RESULT_FAILED', 422],
  ['OPERATION_EVIDENCE_RESULT_INVALID', 422],
  ['REPORT_CARD.DELIVERY.EVIDENCE_REQUIRED', 422],
  ['REPORT_CARD.DELIVERY.SELF_APPROVAL', 403],
  ['REPORT_CARD.DELIVERY.APPROVER_REQUIRED', 403],
  ['REPORT_CARD.DELIVERY.POLICY_INVALID', 422],
  ['REPORT_CARD.DELIVERY.CONFIRMATION_NOT_AVAILABLE', 422],
  ['REPORT_CARD.DELIVERY.OBSERVATION_INVALID', 422],
  ['REPORT_CARD.DELIVERY.CLOCK_INVALID', 422],
  ['REPORT_CARD.DELIVERY.INTENT_CONFLICT', 409],
  ['REPORT_CARD.DELIVERY.POLICY_CHANGED', 409],
  ['REPORT_CARD.DELIVERY.POLICY_NOT_AVAILABLE', 409],
  ['REPORT_CARD.DELIVERY.ISSUE_NOT_CURRENT', 409],
  ['REPORT_CARD.DELIVERY.CHANNEL_NOT_APPROVED', 422],
  ['REPORT_CARD.DELIVERY.OBSERVATION_SUPERSEDED', 409],
  ['REPORT_CARD.DELIVERY.RETRY', 409],
];

describe('AC4 wave-b refusal codes are in the shared registry', () => {
  it.each(EMITTED)('binds %s as a %i refusal', (code, status) => {
    expect(registryEntryFor(code)).toMatchObject({ status });
    const answer = filterException(new HttpException({ code }, status));
    expect(answer.status).toBe(status);
    expect(answer.body.error.code).toBe(code);
    expect(answer.body.error.message_key).not.toBe('error.unregistered');
  });

  it('leaves the registry well formed', () => {
    expect(registryProblems(ERROR_REGISTRY)).toEqual([]);
  });

  it('keeps the weakened settings and the next step a screen acts on', () => {
    for (const details of [
      { family: 'platform.security_profile', weakened_settings: ['a', 'b'] },
      { family: 'security.entry_procedures', next_step: 'INVITE' },
      { field: 'origins', count: 2 },
      { errors: ['bad value'] },
    ]) {
      const answer = filterException(
        versionRefusal('WEAKENING_UNACKNOWLEDGED', 'refused', details),
      );
      expect(answer.body.error.details).toEqual(details);
    }
  });

  it('drops any other detail of a version refusal', () => {
    const answer = filterException(
      versionRefusal('STALE', 'refused', { drafted_by: 'someone' }),
    );
    expect(answer.body.error.details ?? null).toBeNull();
  });

  it('still answers an unknown code as unregistered', () => {
    const answer = filterException(
      new ForbiddenException({ code: 'SECURITY.VERSION.NOT_A_CODE' }),
    );
    expect(answer.body.error.message_key).toBe('error.unregistered');
  });
});
