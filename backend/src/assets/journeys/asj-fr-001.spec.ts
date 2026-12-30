import {
  ACQUISITION_STAGE_CAPABILITY,
  ACQUISITION_STAGES,
  PAYMENT_FIELDS,
  assertStageOrder,
  type AcquisitionStage,
} from './asj-acquisition.helper';
import { ASSET_JOURNEY_OPERATIONS } from './asj-admission.guard';
import { ErrorCode } from '../../common/errors/error-codes';

describe('FR-001 acquisition proceeds through separate recorded stages', () => {
  it('orders request, approval, commitment, receipt, identity, custody and assignment', () => {
    expect(ACQUISITION_STAGES).toEqual([
      'REQUEST',
      'APPROVAL',
      'COMMITMENT',
      'RECEIPT',
      'IDENTITY',
      'AVAILABLE_CUSTODY',
      'ASSIGNMENT',
    ]);
  });

  it('gives every stage its own capability so one never grants another', () => {
    const caps = Object.values(ACQUISITION_STAGE_CAPABILITY);
    expect(new Set(caps).size).toBe(ACQUISITION_STAGES.length);
  });

  it('refuses a stage whose predecessor is not recorded', () => {
    const recorded = new Set<AcquisitionStage>(['REQUEST']);
    expect(() => assertStageOrder('COMMITMENT', recorded)).toThrow(
      expect.objectContaining({ code: ErrorCode.ASSET_APPROVAL_MISSING }),
    );
    recorded.add('APPROVAL');
    expect(() => assertStageOrder('COMMITMENT', recorded)).not.toThrow();
  });

  it('never implies a later stage: a commitment does not record a receipt', () => {
    const recorded = new Set<AcquisitionStage>([
      'REQUEST',
      'APPROVAL',
      'COMMITMENT',
    ]);
    expect(() => assertStageOrder('IDENTITY', recorded)).toThrow();
  });

  it('declares payment fields that no acquisition stage may write', () => {
    expect(PAYMENT_FIELDS).toContain('payment_status');
  });

  it('exposes no ordering or payment operation in the journey catalogue', () => {
    expect(Array.from(ASSET_JOURNEY_OPERATIONS).length).toBeGreaterThan(0);
    for (const op of ASSET_JOURNEY_OPERATIONS) {
      expect(op).not.toMatch(/order\.(create|place)|payment|settle/);
    }
  });
});
