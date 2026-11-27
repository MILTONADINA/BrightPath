import {
  NoProductAnalyticsApproval,
  NoProductAnalyticsSink,
  ProductAnalyticsGate,
} from './product-analytics-gate';

const complete = {
  id: 'evt-1',
  purpose: 'improve',
  lawfulBasisRef: 'basis',
  withdrawalRef: 'withdraw',
  minorSensitiveAssessmentRef: 'assess',
  pseudonymizationRef: 'pseudo',
  providerTransferRef: 'provider',
  samplingRef: 'sample',
  retentionRef: 'retain',
};

describe('ProductAnalyticsGate defaults and decisions', () => {
  it('the default approval and sink disable analytics', async () => {
    const sink = new NoProductAnalyticsSink();
    await expect(
      sink.record({ eventId: 'evt-1', approvalVersion: 'v' }),
    ).resolves.toBeUndefined();
    await expect(
      new NoProductAnalyticsApproval().current(),
    ).resolves.toBeNull();
    const gate = new ProductAnalyticsGate(
      new NoProductAnalyticsApproval(),
      sink,
    );
    await expect(gate.emit('evt-1')).resolves.toBe(false);
  });

  it('refuses incomplete, withdrawn, minor and sensitive subjects and records an allowed event', async () => {
    const record = jest.fn();
    const approval = {
      version: 'v1',
      killSwitchEngaged: false,
      events: [complete],
    };
    const gate = new ProductAnalyticsGate(
      { current: async () => approval },
      { record },
    );
    await expect(gate.decide('missing')).resolves.toEqual({
      decision: 'EVENT_NOT_INVENTORIED',
      version: 'v1',
    });
    await expect(gate.decide('evt-1')).resolves.toEqual({
      decision: 'ALLOWED',
      version: 'v1',
    });
    approval.events = [{ ...complete, id: 'blank', purpose: '   ' }];
    await expect(gate.decide('blank')).resolves.toEqual({
      decision: 'APPROVAL_INCOMPLETE',
      version: 'v1',
    });
    approval.events = [complete];
    await expect(gate.decide('evt-1', { withdrawn: true })).resolves.toEqual({
      decision: 'WITHDRAWN',
      version: 'v1',
    });
    await expect(gate.decide('evt-1', { minor: true })).resolves.toEqual({
      decision: 'MINOR',
      version: 'v1',
    });
    await expect(gate.decide('evt-1', { sensitive: true })).resolves.toEqual({
      decision: 'SENSITIVE',
      version: 'v1',
    });
    await expect(gate.emit('evt-1', {})).resolves.toBe(true);
    expect(record).toHaveBeenCalledWith({
      eventId: 'evt-1',
      approvalVersion: 'v1',
    });
  });

  it('swallows a sink failure', async () => {
    const gate = new ProductAnalyticsGate(
      {
        current: async () => ({
          version: 'v1',
          killSwitchEngaged: false,
          events: [complete],
        }),
      },
      {
        record: async () => {
          throw new Error('down');
        },
      },
    );
    await expect(gate.emit('evt-1')).resolves.toBe(false);
  });
});
