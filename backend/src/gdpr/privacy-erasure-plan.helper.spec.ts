import {
  ConflictException,
  UnprocessableEntityException,
} from '@nestjs/common';
import {
  applyHold,
  buildErasurePlan,
  caseStatus,
  decideExecution,
  ERASURE_COPY_KINDS,
  exceptItem,
  recordOutcome,
} from './privacy-erasure-plan.helper';

// US-24.4 / FR-014 / BP-RIGHTS-ERASE-001 / BP-RIGHTS-ERASE-AC-001.
describe('US-24.4 / FR-014: erasure plan across the complete inventory', () => {
  const copies = ERASURE_COPY_KINDS.map((copyKind) => ({
    copyKind,
    copyRef: `${copyKind}-ref`,
  }));

  it('US-24.4: one pending work item per copy kind, and a duplicate copy is refused', () => {
    const plan = buildErasurePlan(copies);
    expect(plan).toHaveLength(ERASURE_COPY_KINDS.length);
    expect(plan.every((item) => item.state === 'pending')).toBe(true);
    expect(() => buildErasurePlan([...copies, copies[0]])).toThrow(
      UnprocessableEntityException,
    );
  });

  it('US-24.4: a legal hold on the provider copy keeps it unexecuted and the case in progress', () => {
    const plan = buildErasurePlan(copies);
    const providerItem = plan.find((item) => item.copyKind === 'provider');
    expect(providerItem).toBeDefined();
    const provider = applyHold(providerItem ?? plan[0], 'hold-7');
    expect(decideExecution(provider)).toBe('HELD');
    expect(() => recordOutcome(provider, 'completed')).toThrow(
      ConflictException,
    );
    const next = plan.map((item) =>
      item.copyKind === 'provider' ? provider : item,
    );
    expect(caseStatus(next).status).toBe('IN_PROGRESS');
  });

  it('US-24.4 / BP-RIGHTS-ERASE-AC-001: a lawful exception requires a ground and never reopens a completed item', () => {
    const [first] = buildErasurePlan(copies);
    expect(() => exceptItem(first, '  ')).toThrow(UnprocessableEntityException);
    const excepted = exceptItem(
      first,
      'Retention required by law: settled payment record',
    );
    expect(excepted.state).toBe('lawfully_excepted');
    const done = recordOutcome(buildErasurePlan(copies)[1], 'completed');
    expect(() => exceptItem(done, 'ground')).toThrow(ConflictException);
  });

  it('FR-014: a completed item is skipped on retry, never repeated', () => {
    const [first] = buildErasurePlan(copies);
    const done = recordOutcome(first, 'completed');
    expect(decideExecution(done)).toBe('SKIP_TERMINAL');
    expect(() => recordOutcome(done, 'completed')).toThrow(ConflictException);
  });

  it('FR-014: a failed item stays visible, retries and counts attempts, and the case is not complete', () => {
    const plan = buildErasurePlan(copies);
    const failed = recordOutcome(plan[2], 'failed');
    expect(failed.state).toBe('failed');
    expect(decideExecution(failed)).toBe('EXECUTE');
    const status = caseStatus([...plan.slice(0, 2), failed, ...plan.slice(3)]);
    expect(status).toMatchObject({ status: 'IN_PROGRESS', failed: 1 });
    const retried = recordOutcome(failed, 'completed');
    expect(retried.attempts).toBe(2);
  });

  it('FR-014 / SC-004: a case is COMPLETE only when every item is terminal, and an empty inventory is never complete', () => {
    const plan = buildErasurePlan(copies);
    expect(caseStatus([]).status).toBe('IN_PROGRESS');
    const allDone = plan.map((item) =>
      item.copyKind === 'backup'
        ? exceptItem(item, 'Backup age-out per counsel schedule')
        : recordOutcome(item, 'completed'),
    );
    expect(caseStatus(allDone)).toMatchObject({
      status: 'COMPLETE',
      open: 0,
      failed: 0,
    });
  });
});
