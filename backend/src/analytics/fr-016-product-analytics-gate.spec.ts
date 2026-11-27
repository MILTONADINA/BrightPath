import { Test } from '@nestjs/testing';
import {
  PRODUCT_ANALYTICS_APPROVAL,
  PRODUCT_ANALYTICS_SINK,
  ProductAnalyticsApproval,
  ProductAnalyticsEventApproval,
  ProductAnalyticsGate,
} from './product-analytics-gate';
import { ProductAnalyticsGateModule } from './product-analytics-gate.module';

// BP-PRODUCT-ANALYTICS-001 (FR-016, features/feature-04-admissions.md). Optional
// product analytics stay disabled until an approved, complete event inventory
// exists. A withdrawn, minor or sensitive subject, a kill switch, an incomplete
// approval or a provider outage emits nothing and never changes the user's outcome.

const EVENT = 'admissions.lead_received';

function event(over: Partial<ProductAnalyticsEventApproval> = {}) {
  return {
    id: EVENT,
    purpose: 'Count accepted leads',
    lawfulBasisRef: 'basis-1',
    withdrawalRef: 'withdrawal-1',
    minorSensitiveAssessmentRef: 'assessment-1',
    pseudonymizationRef: 'pseudo-1',
    providerTransferRef: 'transfer-1',
    samplingRef: 'sampling-1',
    retentionRef: 'retention-1',
    ...over,
  };
}

function approval(
  over: Partial<ProductAnalyticsApproval> = {},
): ProductAnalyticsApproval {
  return {
    version: 'inventory-v1',
    killSwitchEngaged: false,
    events: [event()],
    ...over,
  };
}

async function gateWith(
  current: ProductAnalyticsApproval | null | Error,
  sink = { record: jest.fn().mockResolvedValue(undefined) },
) {
  const moduleRef = await Test.createTestingModule({
    providers: [
      ProductAnalyticsGate,
      {
        provide: PRODUCT_ANALYTICS_APPROVAL,
        useValue: {
          current: async () => {
            if (current instanceof Error) throw current;
            return current;
          },
        },
      },
      { provide: PRODUCT_ANALYTICS_SINK, useValue: sink },
    ],
  }).compile();
  return { gate: moduleRef.get(ProductAnalyticsGate), sink };
}

describe('BP-PRODUCT-ANALYTICS-001 (FR-016) product analytics gate', () => {
  it('is disabled by default: the bound module has no approval and emits nothing', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ProductAnalyticsGateModule],
    }).compile();
    const gate = moduleRef.get(ProductAnalyticsGate);

    await expect(gate.decide(EVENT)).resolves.toEqual({
      decision: 'NO_APPROVAL',
      version: null,
    });
    await expect(gate.emit(EVENT)).resolves.toBe(false);
  });

  it('emits an inventoried event once, as an event id and approval version with no identifier', async () => {
    const { gate, sink } = await gateWith(approval());

    await expect(gate.emit(EVENT)).resolves.toBe(true);
    expect(sink.record).toHaveBeenCalledTimes(1);
    expect(sink.record).toHaveBeenCalledWith({
      eventId: EVENT,
      approvalVersion: 'inventory-v1',
    });
  });

  it.each<[string, ProductAnalyticsApproval, object, string]>([
    [
      'an engaged kill switch',
      approval({ killSwitchEngaged: true }),
      {},
      'KILL_SWITCH',
    ],
    [
      'an event outside the inventory',
      approval({ events: [] }),
      {},
      'EVENT_NOT_INVENTORIED',
    ],
    [
      'an incomplete approval (no withdrawal path)',
      approval({ events: [event({ withdrawalRef: ' ' })] }),
      {},
      'APPROVAL_INCOMPLETE',
    ],
    ['a withdrawn subject', approval(), { withdrawn: true }, 'WITHDRAWN'],
    ['a minor', approval(), { minor: true }, 'MINOR'],
    ['a sensitive subject', approval(), { sensitive: true }, 'SENSITIVE'],
  ])('emits nothing for %s', async (_name, current, subject, decision) => {
    const { gate, sink } = await gateWith(current);

    await expect(gate.decide(EVENT, subject)).resolves.toMatchObject({
      decision,
    });
    await expect(gate.emit(EVENT, subject)).resolves.toBe(false);
    expect(sink.record).not.toHaveBeenCalled();
  });

  it('never throws when the approval source or the provider is down (outage is not a user failure)', async () => {
    const brokenSource = await gateWith(new Error('approval store down'));
    const brokenSink = await gateWith(approval(), {
      record: jest.fn().mockRejectedValue(new Error('provider down')),
    });

    await expect(brokenSource.gate.emit(EVENT)).resolves.toBe(false);
    await expect(brokenSink.gate.emit(EVENT)).resolves.toBe(false);
  });
});
