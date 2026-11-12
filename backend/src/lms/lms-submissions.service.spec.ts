import { LmsAttemptSubmitService } from './lms-attempt-submit.service';
import { LmsAttemptWithdrawService } from './lms-attempt-withdraw.service';
import {
  scenario0637,
  scenario0641,
  type LmsLearnerPortFactory,
} from './lms-assignment-model-anchor-scenarios.spec-helper';

/**
 * BPB-LMS-ASSIGNMENT-MODEL D3 server primitives for the learner submission services
 * (feature 65): LmsAttemptSubmitService and LmsAttemptWithdrawService over the in-memory
 * model tables. The port records that every submit and withdraw went through those two
 * services, so the anchors prove the services themselves.
 */
function recordingPort(calls: string[]): LmsLearnerPortFactory {
  return (s) => {
    expect(s.submit).toBeInstanceOf(LmsAttemptSubmitService);
    expect(s.withdraw).toBeInstanceOf(LmsAttemptWithdrawService);
    return {
      createDraft: (u, a, b, k) => s.lifecycle.createDraft(u, a, b, k),
      submit: (u, a, b, k) => {
        calls.push('submit');
        return s.submit.submit(u, a, b, k);
      },
      withdraw: (u, a, id, b, k) => {
        calls.push('withdraw');
        return s.withdraw.withdraw(u, a, id, b, k);
      },
    };
  };
}

describe('BPB-LMS-ASSIGNMENT-MODEL D3 server primitives', () => {
  it('BP-BLUEPRINT-0637-AC-001: Retry a submitted assignment and replace its receipt timestamp', async () => {
    const calls: string[] = [];
    await scenario0637(recordingPort(calls));
    // The lost-response retry was a second submit call that created nothing.
    expect(calls.filter((c) => c === 'submit')).toHaveLength(3);
    expect(calls).toContain('withdraw');
  });

  it('BP-BLUEPRINT-0641-AC-001: Resubmit or withdraw a learner attempt', async () => {
    const calls: string[] = [];
    await scenario0641(recordingPort(calls));
    expect(calls.slice(0, 3)).toEqual(['submit', 'submit', 'withdraw']);
  });
});
