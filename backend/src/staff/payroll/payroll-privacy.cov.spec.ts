import { payrollAggregate, redactForLog } from './payroll-privacy';

describe('payroll privacy remaining branches', () => {
  it('redacts arrays and a key that is exactly net', () => {
    expect(redactForLog([{ net: '1.00', note: 'ok' }])).toEqual([
      { net: '[REDACTED]', note: 'ok' },
    ]);
    expect(redactForLog('plain')).toBe('plain');
    expect(redactForLog(null)).toBeNull();
  });

  it('adds a second currency onto an existing total', () => {
    const line = (employeeId: string, currency: string, amount: string) => ({
      employeeId,
      kind: 'NET' as const,
      amount,
      currency,
      ruleId: null,
      sourceRef: 'src',
    });
    const outcome = payrollAggregate({
      requester: {
        tenantId: 't',
        organizationId: 'o',
        purpose: 'payroll',
        capabilities: ['payroll.aggregate.read'],
      },
      run: { tenantId: 't', organizationId: 'o' },
      lines: [
        line('e1', 'ZAR', '1.00'),
        line('e1', 'ZAR', '2.00'),
        line('e2', 'USD', '3.00'),
        line('e3', 'USD', '4.00'),
      ],
      minCohortSize: 2,
    });
    expect(outcome.status).toBe('OK');
  });
});
