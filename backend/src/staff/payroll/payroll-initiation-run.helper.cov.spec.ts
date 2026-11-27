import {
  initiateRun,
  newInstructionLedgers,
} from './payroll-initiation-run.helper';
import type { PaymentLedger } from './payroll-payment';
import type { StoredPayrollRun } from './payroll-run-context';

function ledger(id: string): PaymentLedger {
  return {
    instruction: {
      id,
      effectId: 'eff-' + id,
      employeeId: 'emp-1',
      amount: '10.00',
      currency: 'ZAR',
    },
    facts: [],
  };
}

describe('initiateRun lost response', () => {
  it('records a lost response for an instruction this request did not create', async () => {
    const run = {
      id: 'run-1',
      ledgers: [ledger('old-1')],
      initiationIntentId: 'intent-1',
      calculation: { lines: [] },
    } as unknown as StoredPayrollRun;
    const stored: StoredPayrollRun[] = [];
    const store = {
      put: jest.fn(async (next: StoredPayrollRun) => {
        stored.push(next);
        return next;
      }),
    };
    const adapter = { initiate: jest.fn() };
    const result = await initiateRun({
      store: store as never,
      run,
      intentId: 'intent-1',
      adapter: adapter as never,
      environment: 'SANDBOX',
      actorId: 'actor-1',
    });
    expect(adapter.initiate).not.toHaveBeenCalled();
    expect(result.created).toBe(0);
    expect(result.ledgers[0].facts.map((f) => f.kind)).toContain(
      'INITIATION_LOST_RESPONSE',
    );
    expect(store.put).toHaveBeenCalled();
    expect(newInstructionLedgers(run)).toEqual([]);
  });

  it('does not call the provider again when every ledger already has an outcome', async () => {
    const done = ledger('done-1');
    done.facts.push({
      id: 'effect:eff-done-1:initiation',
      kind: 'INITIATION_LOST_RESPONSE',
      instructionId: 'done-1',
      employeeId: 'emp-1',
      amount: '10.00',
      currency: 'ZAR',
      evidence: null,
    });
    const run = {
      id: 'run-1',
      ledgers: [done],
      initiationIntentId: 'intent-1',
      calculation: { lines: [] },
    } as unknown as StoredPayrollRun;
    const store = { put: jest.fn(async (next: StoredPayrollRun) => next) };
    const result = await initiateRun({
      store: store as never,
      run,
      intentId: 'intent-1',
      adapter: { initiate: jest.fn() } as never,
      environment: 'SANDBOX',
      actorId: 'actor-1',
    });
    expect(result.ledgers[0]).toBe(done);
    expect(store.put).not.toHaveBeenCalled();
  });
});
