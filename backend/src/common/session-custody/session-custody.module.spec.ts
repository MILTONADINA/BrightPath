import { Logger } from '@nestjs/common';
import { SessionCustodyModule } from './session-custody.module';
import {
  CUSTODY_VERDICT_LABELS,
  recordCustodyVerdict,
  setSessionCustodyMetricSink,
} from './session-custody-metrics.helper';

describe('SessionCustodyModule', () => {
  afterEach(() => {
    setSessionCustodyMetricSink(null);
    jest.restoreAllMocks();
  });

  it('routes custody metric updates to a structured log line', () => {
    const log = jest
      .spyOn(Logger.prototype, 'log')
      .mockImplementation(() => undefined);
    new SessionCustodyModule();
    recordCustodyVerdict(CUSTODY_VERDICT_LABELS[0]);
    expect(log).toHaveBeenCalledTimes(1);
    expect(String(log.mock.calls[0][0])).toContain(
      'custody_claim_verdict_total',
    );
  });
});
