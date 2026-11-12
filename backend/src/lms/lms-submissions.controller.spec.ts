import { LmsSubmissionsController } from './lms-submissions.controller';
import {
  scenario0636,
  scenario0641,
  type LmsLearnerPortFactory,
} from './lms-assignment-model-anchor-scenarios.spec-helper';

/**
 * BPB-LMS-ASSIGNMENT-MODEL D4 joined journey (feature 65): the learner routes of
 * LmsSubmissionsController over the real attempt services and the in-memory model tables.
 * The student comes from the principal and the Idempotency-Key from the header, exactly as
 * the HTTP layer passes them; the body never names a student, tenant or school.
 */
const viaController =
  (seen: Array<{ route: string; key: string }>): LmsLearnerPortFactory =>
  (s) => {
    const controller = new LmsSubmissionsController(
      s.submit,
      s.lifecycle,
      s.withdraw,
    );
    const req = (sub: string, key: string) =>
      ({ user: { sub }, headers: { 'idempotency-key': key } }) as never;
    return {
      createDraft: (u, a, b, k) => {
        seen.push({ route: 'attempts', key: k });
        return controller.createAttempt(a, b, req(u, k));
      },
      submit: (u, a, b, k) => {
        seen.push({ route: 'submit', key: k });
        return controller.submit(a, b, req(u, k));
      },
      withdraw: (u, a, id, b, k) => {
        seen.push({ route: 'withdraw', key: k });
        return controller.withdraw(a, id, b, req(u, k));
      },
    };
  };

describe('BPB-LMS-ASSIGNMENT-MODEL D4 joined journey', () => {
  it('BP-BLUEPRINT-0636-AC-001: Submit a prohibited file type under an otherwise valid format', async () => {
    const seen: Array<{ route: string; key: string }> = [];
    await scenario0636(viaController(seen));
    // Both the shipped-profile denial and the unaccepted-object refusal came through the
    // submit route.
    expect(seen.map((s) => s.route)).toEqual(['submit', 'submit']);
  });

  it('BP-BLUEPRINT-0641-AC-001: Resubmit or withdraw a learner attempt', async () => {
    const seen: Array<{ route: string; key: string }> = [];
    await scenario0641(viaController(seen));
    expect(seen.map((s) => s.route)).toEqual([
      'submit',
      'submit',
      'withdraw',
      'withdraw',
    ]);
  });

  it('a learner route without an Idempotency-Key header is refused before any write', async () => {
    const controller = new LmsSubmissionsController(
      { submit: jest.fn() } as never,
      { createDraft: jest.fn() } as never,
      { withdraw: jest.fn() } as never,
    );
    expect(() =>
      controller.submit(
        'asg-1',
        { intent_id: 'i' } as never,
        { user: { sub: 'u-student' }, headers: {} } as never,
      ),
    ).toThrow(expect.objectContaining({ code: 'VALIDATION.FIELD_REQUIRED' }));
  });
});
