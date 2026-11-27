import { ErrorCode } from '../common/errors/error-codes';
import {
  AttendancePolicyVersion,
  LearnerRegistration,
  adverseDecisionRetainsRights,
  attendanceUnit,
} from './tertiary-attendance-unit-policy.helper';

const policy: AttendancePolicyVersion = {
  policyId: 'pol-1',
  version: 3,
  approved: true,
  rules: {
    'off-1': {
      unit: 'offering',
      sessionKinds: ['lecture', 'lab'],
      threshold: 0.6,
    },
  },
};
const reg: LearnerRegistration = {
  learnerId: 'l1',
  unitKey: 'off-1',
  registeredKinds: ['lecture'],
  exemptItemIds: [],
  accommodatedItemIds: [],
};
const items = [
  { id: 's1', kind: 'lecture' },
  { id: 's2', kind: 'lab' },
  { id: 's3', kind: 'lecture' },
];

describe('FR-002 attendance unit and denominator follow the exact policy version', () => {
  it('counts only sessions the learner is registered for and stamps the policy version', () => {
    const r = attendanceUnit(policy, reg, items);
    expect(r).toMatchObject({
      status: 'resolved',
      policyVersion: 3,
      threshold: 0.6,
      denominator: 2,
    });
  });

  it('removes exempt and accommodated sessions from the denominator', () => {
    const r = attendanceUnit(
      policy,
      { ...reg, exemptItemIds: ['s1'], accommodatedItemIds: ['s3'] },
      items,
    );
    expect(r).toMatchObject({ status: 'resolved', denominator: null });
  });

  it('missing rule, unapproved policy or missing threshold is pending review, never 75 percent', () => {
    for (const p of [
      null,
      { ...policy, approved: false },
      { ...policy, rules: {} },
      {
        ...policy,
        rules: { 'off-1': { ...policy.rules['off-1'], threshold: Number.NaN } },
      },
    ]) {
      const r = attendanceUnit(p, reg, items);
      expect(r.status).toBe('pending_review');
      if (r.status === 'pending_review') {
        expect(r.code).toBe(
          ErrorCode.TERTIARY_ATTENDANCE_POLICY_PENDING_REVIEW,
        );
      }
    }
  });

  it('zero scheduled sessions leave the denominator undefined', () => {
    expect(attendanceUnit(policy, reg, [])).toMatchObject({
      denominator: null,
    });
  });

  it('an adverse decision is valid only when authorised with notice and appeal', () => {
    expect(
      adverseDecisionRetainsRights({
        adverse: true,
        authorisedBy: 'u',
        noticeIssued: true,
        appealAvailable: true,
      }),
    ).toBe(true);
    expect(
      adverseDecisionRetainsRights({
        adverse: true,
        authorisedBy: 'u',
        noticeIssued: true,
        appealAvailable: false,
      }),
    ).toBe(false);
    expect(
      adverseDecisionRetainsRights({
        adverse: true,
        authorisedBy: null,
        noticeIssued: true,
        appealAvailable: true,
      }),
    ).toBe(false);
  });
});
