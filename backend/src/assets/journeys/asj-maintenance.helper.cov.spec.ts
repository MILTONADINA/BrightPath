import { ErrorCode } from '../../common/errors/error-codes';
import {
  assertAcceptance,
  assertWorkOrderCapture,
} from './asj-maintenance.helper';

describe('maintenance helper invalid cost and state', () => {
  it('rejects a negative cost', () => {
    expect(() =>
      assertWorkOrderCapture({
        parts: [],
        costAmount: '-1',
        costCurrency: 'KES',
        evidenceRef: 'ev',
      }),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.ASSET_WORK_ORDER_INVALID }),
    );
  });

  it('rejects acceptance of a work order that is not issued', () => {
    expect(() =>
      assertAcceptance({
        inspectorId: 'insp',
        performerId: 'perf',
        inspectionOutcome: 'PASSED',
        safetyInspectionRef: 'ref',
        workOrderState: 'DRAFT',
      }),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.ASSET_TRANSITION_INVALID }),
    );
  });
});
