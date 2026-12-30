import { Prisma } from '@prisma/client';
import { ErrorCode } from './errors/error-codes';
import {
  ACQUISITION_STAGE_CAPABILITY,
  ACQUISITION_STAGES,
  PAYMENT_FIELDS,
  advisoryFor,
  assertStageOrder,
  assertUnitMatches,
  planReceiptLines,
  resolveDuplicateDelivery,
} from '../assets/journeys/asj-acquisition.helper';
import {
  ACTIVE_RESERVATION_STATES,
  assertReservable,
  assertSameHandover,
  decideAcknowledgement,
  decideTransition,
  statusAfterTransition,
} from '../assets/journeys/asj-handover.helper';
import {
  assertAcceptance,
  assertWorkOrderCapture,
  planOutOfService,
  versionsAfterAcceptance,
} from '../assets/journeys/asj-maintenance.helper';
import {
  IRREVERSIBLE_METHODS,
  assertDisposalState,
  assertEvidenceMatches,
  assertForwardCorrection,
  assertReviewComplete,
  assertSeparationOfDuties,
  decideReversal,
  refuseReversal,
} from '../assets/journeys/asj-disposal.helper';
import {
  inAsOfCohort,
  partitionByCurrency,
  registerRow,
  registerState,
} from '../assets/journeys/asj-reports.helper';
import { assertReportFieldsAuthorized } from '../assets/journeys/asj-reports-identity.helper';
import {
  CLASS_ACTIVATION_INPUTS,
  assertClassActivatedFor,
  missingActivationInputs,
  scanIdentityHint,
} from '../assets/journeys/asj-class-activation.helper';
import {
  assertScanBatchBounds,
  duplicateDecision,
  precheckItem,
  revalidateItem,
  type ScanItem,
} from '../assets/journeys/asj-scan-intents.helper';

const D = (v: string | number) => new Prisma.Decimal(v);
const ACTOR = '44444444-4444-4444-8444-444444444444';
const OTHER = '55555555-5555-4555-8555-555555555555';

function code(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (error) {
    return (error as { code?: string }).code;
  }
  return undefined;
}

function scanItem(over: Partial<ScanItem> = {}): ScanItem {
  return {
    schemaVersion: 1,
    principalId: ACTOR,
    deviceId: 'device-1',
    deviceSequence: 1,
    assetId: null,
    identityHint: 'BC-1',
    baseVersion: 7,
    quantity: '1',
    unit: 'each',
    capturedAt: '2026-12-01T08:00:00Z',
    ...over,
  };
}

const fullInputs = {
  device_network: 'wifi',
  part_lead_time_days: 14,
  maintenance_lead_time_days: 7,
  power_environment: 'grid + ups',
  scanner_available: true,
  local_unit: 'each',
  local_currency: 'KES',
  procurement_accounting_ref: 'PA-1',
  specialist_safety_ref: 'SAFE-1',
};

describe('graph asset-stock-journeys policy', () => {
  it('BP-BLUEPRINT-0757-AC-001: Partial or duplicate delivery is recorded without implying payment', () => {
    // Commitment of 20; first delivery of 12 is fully accepted.
    const first = planReceiptLines({
      committed: D(20),
      previouslyAccepted: D(0),
      delivered: D(12),
      refused: D(0),
      excessPolicy: 'REFUSE',
    });
    expect(first.map((l) => [l.kind, l.quantity.toString()])).toEqual([
      ['ACCEPTED', '12'],
    ]);
    // A later delivery of 10 with 8 open: 8 accepted, 2 refused with a reason.
    const excess = planReceiptLines({
      committed: D(20),
      previouslyAccepted: D(12),
      delivered: D(10),
      refused: D(0),
      excessPolicy: 'REFUSE',
    });
    expect(
      excess.map((l) => [l.kind, l.quantity.toString(), l.reason]),
    ).toEqual([
      ['ACCEPTED', '8', null],
      ['REFUSED', '2', 'EXCESS_OVER_COMMITMENT'],
    ]);
    // School policy may accept the excess, but only with a reason.
    expect(
      planReceiptLines({
        committed: D(20),
        previouslyAccepted: D(12),
        delivered: D(10),
        refused: D(0),
        excessPolicy: 'ACCEPT_EXCESS',
        excessReason: 'kept for spare',
      }).map((l) => l.kind),
    ).toEqual(['ACCEPTED', 'ACCEPTED_EXCESS']);
    expect(
      code(() =>
        planReceiptLines({
          committed: D(20),
          previouslyAccepted: D(12),
          delivered: D(10),
          refused: D(0),
          excessPolicy: 'ACCEPT_EXCESS',
        }),
      ),
    ).toBe(ErrorCode.VALIDATION_FIELD_REQUIRED);
    // The duplicate delivery note returns the same receipt; a different body conflicts.
    expect(
      resolveDuplicateDelivery({ id: 'r-1', request_digest: 'd' }, 'd'),
    ).toEqual({ replayOf: 'r-1' });
    expect(
      code(() =>
        resolveDuplicateDelivery({ id: 'r-1', request_digest: 'd' }, 'x'),
      ),
    ).toBe(ErrorCode.ASSET_RECEIPT_CONFLICT);
    expect(code(() => assertUnitMatches('box', 'kg'))).toBe(
      ErrorCode.ASSET_UNIT_MISMATCH,
    );
    // Stages stay separate: each has its own capability, none is a payment.
    expect(new Set(Object.values(ACQUISITION_STAGE_CAPABILITY)).size).toBe(
      ACQUISITION_STAGES.length,
    );
    for (const cap of Object.values(ACQUISITION_STAGE_CAPABILITY)) {
      expect(cap).not.toMatch(/pay|settle/);
    }
    expect(PAYMENT_FIELDS).toContain('payment_status');
    expect(
      code(() => assertStageOrder('RECEIPT', new Set(['REQUEST', 'APPROVAL']))),
    ).toBe(ErrorCode.ASSET_APPROVAL_MISSING);
    expect(
      code(() => assertStageOrder('ASSIGNMENT', new Set(['RECEIPT']))),
    ).toBe(ErrorCode.ASSET_APPROVAL_MISSING);
    expect(() =>
      assertStageOrder(
        'RECEIPT',
        new Set(['REQUEST', 'APPROVAL', 'COMMITMENT']),
      ),
    ).not.toThrow();
  });

  it('BP-BLUEPRINT-0758-AC-001: Concurrent assignment and a lost acknowledgement allocate one asset', () => {
    // Base custody version 7: the winner moved it to 8, the loser is stale.
    expect(() =>
      assertReservable({ custody_version: 7, status: 'in_use' }, 7, false),
    ).not.toThrow();
    expect(
      code(() =>
        assertReservable({ custody_version: 8, status: 'in_use' }, 7, false),
      ),
    ).toBe(ErrorCode.ASSET_STALE_CUSTODY);
    expect(ACTIVE_RESERVATION_STATES).toEqual([
      'RESERVED',
      'HANDED_OVER',
      'ACKNOWLEDGED',
    ]);
    // A lost acknowledgement response reconciles against the same handover.
    const later = new Date('2026-12-01T09:00:00Z');
    expect(
      decideAcknowledgement(
        {
          recipient_id: ACTOR,
          state: 'ACKNOWLEDGED',
          expires_at: new Date('2026-12-02T00:00:00Z'),
        },
        ACTOR,
        later,
      ),
    ).toEqual({ kind: 'REPLAY' });
    expect(
      code(() =>
        decideAcknowledgement(
          {
            recipient_id: ACTOR,
            state: 'AWAITING_ACK',
            expires_at: new Date('2026-12-02T00:00:00Z'),
          },
          OTHER,
          later,
        ),
      ),
    ).toBe(ErrorCode.ASSET_HANDOVER_NOT_RECIPIENT);
    expect(assertSameHandover({ reservation_id: 'res-1' }, 'res-1')).toBe(true);
    expect(
      code(() => assertSameHandover({ reservation_id: 'res-1' }, 'res-2')),
    ).toBe(ErrorCode.ASSET_HANDOVER_CONFLICT);
    // Revocation, loss, return and reassignment append APPLIED/PENDING/CONFLICT.
    const base = {
      baseCustodyVersion: 8,
      currentCustodyVersion: 8,
      reservationState: 'ACKNOWLEDGED' as const,
    };
    expect(decideTransition({ ...base, kind: 'REVOKE' })).toBe('APPLIED');
    expect(decideTransition({ ...base, kind: 'LOST' })).toBe('APPLIED');
    expect(statusAfterTransition('LOST')).toBe('lost');
    expect(
      decideTransition({ ...base, kind: 'RETURN', currentCustodyVersion: 9 }),
    ).toBe('CONFLICT');
    expect(
      decideTransition({
        ...base,
        kind: 'REASSIGN',
        toHolderId: OTHER,
        reservationState: 'HANDED_OVER',
      }),
    ).toBe('PENDING');
    expect(code(() => decideTransition({ ...base, kind: 'REASSIGN' }))).toBe(
      ErrorCode.VALIDATION_FIELD_REQUIRED,
    );
  });

  it('BP-BLUEPRINT-0759-AC-001: A fault resolution without inspection keeps the asset out of service', () => {
    expect(planOutOfService(null)).toEqual({ kind: 'OPEN_CONTROL' });
    expect(planOutOfService({ id: 'oos-1' })).toEqual({
      kind: 'KEEP_EXISTING',
      controlId: 'oos-1',
    });
    expect(
      assertWorkOrderCapture({
        parts: [{ name: 'fuse', quantity: '2', unit: 'each' }],
        costAmount: '120.50',
        costCurrency: 'KES',
        evidenceRef: 'EV-1',
      }).toString(),
    ).toBe('120.5');
    expect(
      code(() =>
        assertWorkOrderCapture({
          parts: [],
          costAmount: '1',
          costCurrency: 'KES',
          evidenceRef: ' ',
        }),
      ),
    ).toBe(ErrorCode.ASSET_WORK_ORDER_INVALID);
    const acceptance = {
      inspectorId: OTHER,
      performerId: ACTOR,
      inspectionOutcome: 'PASSED' as const,
      safetyInspectionRef: 'SI-1',
      workOrderState: 'ISSUED',
    };
    // Resolution recorded without the safety inspection: not an acceptance.
    expect(
      code(() =>
        assertAcceptance({ ...acceptance, safetyInspectionRef: null }),
      ),
    ).toBe(ErrorCode.ASSET_ACCEPTANCE_MISSING);
    expect(
      code(() =>
        assertAcceptance({ ...acceptance, inspectionOutcome: 'FAILED' }),
      ),
    ).toBe(ErrorCode.ASSET_ACCEPTANCE_MISSING);
    expect(
      code(() => assertAcceptance({ ...acceptance, inspectorId: ACTOR })),
    ).toBe(ErrorCode.ASSET_SEPARATION_OF_DUTIES);
    expect(() => assertAcceptance(acceptance)).not.toThrow();
    // Valid acceptance moves the exact condition and custody versions.
    expect(
      versionsAfterAcceptance({ custody_version: 7, condition_version: 3 }),
    ).toEqual({ custodyVersion: 8, conditionVersion: 4 });
  });

  it('BP-BLUEPRINT-0760-AC-001: A permitted disposal needs review, approval and evidence; refusals leave history', () => {
    try {
      assertReviewComplete({ valuation: true, data: false, safety: false });
      throw new Error('expected a refusal');
    } catch (error) {
      expect(error).toMatchObject({
        code: ErrorCode.ASSET_DISPOSAL_REVIEW_MISSING,
        details: { missing: ['data', 'safety'] },
      });
    }
    expect(() =>
      assertReviewComplete({ valuation: true, data: true, safety: true }),
    ).not.toThrow();
    expect(code(() => assertSeparationOfDuties(ACTOR, ACTOR))).toBe(
      ErrorCode.ASSET_SEPARATION_OF_DUTIES,
    );
    expect(() => assertSeparationOfDuties(ACTOR, OTHER)).not.toThrow();
    // Evidence is accepted only after approval and only for the approved method.
    expect(code(() => assertDisposalState('REVIEWED', 'APPROVED'))).toBe(
      ErrorCode.ASSET_TRANSITION_INVALID,
    );
    expect(code(() => assertEvidenceMatches('DESTRUCTION', 'SALE'))).toBe(
      ErrorCode.ASSET_DISPOSAL_PRECONDITION_FAILED,
    );
    expect(() =>
      assertEvidenceMatches('DESTRUCTION', 'DESTRUCTION'),
    ).not.toThrow();
    // Destruction can never be undone into available stock.
    expect(
      decideReversal({
        state: 'DISPOSED',
        method: 'DESTRUCTION',
        custodyRecoverable: true,
        custodyVerificationRef: 'CV-1',
      }),
    ).toEqual({ kind: 'FORWARD_CORRECTION_ONLY' });
  });

  it('BP-BLUEPRINT-0760-FRESH026-AC-001: A mistaken disposal is reversed only when custody is recoverable', () => {
    for (const method of ['TRANSFER', 'DONATION']) {
      expect(
        decideReversal({
          state: 'DISPOSED',
          method,
          custodyRecoverable: true,
          custodyVerificationRef: 'CV-1',
        }),
      ).toEqual({ kind: 'REVERSE' });
      expect(
        decideReversal({
          state: 'DISPOSED',
          method,
          custodyRecoverable: false,
          custodyVerificationRef: 'CV-1',
        }),
      ).toEqual({ kind: 'FORWARD_CORRECTION_ONLY' });
      expect(
        decideReversal({
          state: 'DISPOSED',
          method,
          custodyRecoverable: true,
          custodyVerificationRef: '  ',
        }),
      ).toEqual({ kind: 'FORWARD_CORRECTION_ONLY' });
    }
    // Only a completed disposal is reversible; a reversed one is not reversed again.
    expect(
      code(() =>
        decideReversal({
          state: 'REVERSED',
          method: 'TRANSFER',
          custodyRecoverable: true,
          custodyVerificationRef: 'CV-1',
        }),
      ),
    ).toBe(ErrorCode.ASSET_TRANSITION_INVALID);
  });

  it('BP-BLUEPRINT-0760-FRESH026-AC-002: Irreversible disposals get forward corrections only', () => {
    expect([...IRREVERSIBLE_METHODS].sort()).toEqual(['DESTRUCTION', 'SALE']);
    for (const method of IRREVERSIBLE_METHODS) {
      expect(
        decideReversal({
          state: 'DISPOSED',
          method,
          custodyRecoverable: true,
          custodyVerificationRef: 'CV-1',
        }),
      ).toEqual({ kind: 'FORWARD_CORRECTION_ONLY' });
    }
    expect(refuseReversal()).toMatchObject({
      code: ErrorCode.ASSET_DISPOSAL_PRECONDITION_FAILED,
    });
    expect(() =>
      assertForwardCorrection({
        state: 'DISPOSED',
        classification: 'IT_EQUIPMENT',
      }),
    ).not.toThrow();
    expect(() =>
      assertForwardCorrection({
        state: 'DISPOSED',
        valueAmount: '40.00',
        valueCurrency: 'KES',
      }),
    ).not.toThrow();
    expect(
      code(() =>
        assertForwardCorrection({ state: 'DISPOSED', valueAmount: '40.00' }),
      ),
    ).toBe(ErrorCode.VALIDATION_FIELD_REQUIRED);
    expect(code(() => assertForwardCorrection({ state: 'DISPOSED' }))).toBe(
      ErrorCode.VALIDATION_FIELD_REQUIRED,
    );
    expect(
      code(() =>
        assertForwardCorrection({ state: 'APPROVED', classification: 'X' }),
      ),
    ).toBe(ErrorCode.ASSET_TRANSITION_INVALID);
  });

  it('BP-BLUEPRINT-0761-AC-001: A threshold crossing yields only an advisory', () => {
    const updatedAt = new Date('2026-12-01T08:00:00Z');
    const item = {
      id: 'item-1',
      organization_id: 'school-1',
      current_quantity: D(4),
      min_stock_level: D(5),
      unit: 'box',
      updated_at: updatedAt,
    };
    const advisory = advisoryFor(item);
    expect(advisory).toEqual({
      itemId: 'item-1',
      organizationId: 'school-1',
      threshold: D(5),
      observed: D(4),
      unit: 'box',
      sourceVersion: `${updatedAt.toISOString()}|4`,
    });
    // Advisory only: no order, commitment, payment or charge field.
    expect(Object.keys(advisory!).join(' ')).not.toMatch(
      /order|commit|pay|charge|amount|price/i,
    );
    // The same projection (re-run, duplicate receipt) gives the same source version.
    expect(advisoryFor({ ...item })?.sourceVersion).toBe(
      advisory!.sourceVersion,
    );
    expect(advisoryFor({ ...item, current_quantity: D(6) })).toBeNull();
    expect(advisoryFor({ ...item, min_stock_level: null })).toBeNull();
  });

  it('BP-BLUEPRINT-0762-AC-001: Reports keep disposed and missing assets and separate currencies', () => {
    expect(registerState('disposed', false)).toBe('DISPOSED');
    expect(registerState('lost', false)).toBe('MISSING');
    expect(registerState('in_use', true)).toBe('OUT_OF_SERVICE');
    const row = registerRow(
      {
        id: 'a-1',
        asset_code: 'A-1',
        asset_name: 'Projector',
        asset_category_id: 'cat',
        status: 'disposed',
        condition: null,
        purchase_date: null,
        purchase_price: null,
        purchase_currency: null,
        custody_version: 3,
        created_at: new Date('2026-01-01T00:00:00Z'),
      },
      false,
    );
    expect(row).toMatchObject({
      state: 'DISPOSED',
      purchaseCost: null,
      missing: ['purchase_date', 'purchase_price', 'purchase_currency'],
    });
    // Before acquisition the asset is absent, not zero-valued.
    expect(
      inAsOfCohort(
        { purchase_date: new Date('2026-06-01'), created_at: new Date() },
        new Date('2026-05-31'),
      ),
    ).toBe(false);
    const { partitions, currencyMissingCount } = partitionByCurrency([
      {
        purchase_currency: 'USD',
        _count: { _all: 1 },
        _sum: { purchase_price: D('10') },
      },
      {
        purchase_currency: 'KES',
        _count: { _all: 2 },
        _sum: { purchase_price: D('1500') },
      },
      {
        purchase_currency: null,
        _count: { _all: 1 },
        _sum: { purchase_price: D('99') },
      },
    ]);
    expect(partitions).toEqual([
      { currency: 'KES', assetCount: 2, recordedCost: '1500.0000' },
      { currency: 'USD', assetCount: 1, recordedCost: '10.0000' },
    ]);
    expect(currencyMissingCount).toBe(1);
    expect(code(() => assertReportFieldsAuthorized(['holderEmail']))).toBe(
      ErrorCode.ASSET_REPORT_IDENTITY_FIELD_DENIED,
    );
    expect(() => assertReportFieldsAuthorized(['assetCode'])).not.toThrow();
  });

  it('BP-BLUEPRINT-0763-AC-001: Class activation needs real inputs and a scan never proves custody', () => {
    expect(missingActivationInputs(null)).toEqual([...CLASS_ACTIVATION_INPUTS]);
    expect(missingActivationInputs(fullInputs)).toEqual([]);
    try {
      assertClassActivatedFor(
        {
          scanner_available: true,
          local_unit: 'each',
          part_lead_time_days: -1,
        },
        'acquisition',
      );
      throw new Error('expected a block');
    } catch (error) {
      expect(error).toMatchObject({
        code: ErrorCode.ASSET_CLASS_INPUTS_MISSING,
        details: {
          missing: [
            'device_network',
            'part_lead_time_days',
            'maintenance_lead_time_days',
            'power_environment',
            'local_currency',
            'procurement_accounting_ref',
            'specialist_safety_ref',
          ],
        },
      });
    }
    expect(() => assertClassActivatedFor(fullInputs, 'disposal')).not.toThrow();
    expect(
      code(() =>
        assertClassActivatedFor(
          { ...fullInputs, scanner_available: false },
          'scan',
        ),
      ),
    ).toBe(ErrorCode.ASSET_CLASS_INPUTS_MISSING);
    // A barcode at an unverified location is an identity hint only.
    const hint = scanIdentityHint({
      barcode: ' BC-1 ',
      scannedAt: new Date('2026-12-01T08:00:00Z'),
      locationVerified: false,
    });
    expect(hint).toEqual({
      identityHint: 'BC-1',
      observedAt: new Date('2026-12-01T08:00:00Z'),
      custodyEffect: 'NONE',
    });
    expect(Object.keys(hint)).not.toEqual(
      expect.arrayContaining(['location', 'custodyVersion', 'holderId']),
    );
  });

  it('BP-BLUEPRINT-0765-AC-001: Offline scans replay as typed intents and never become authority', () => {
    expect(precheckItem(scanItem({ schemaVersion: 9 }), ACTOR)).toEqual({
      result: 'UNSUPPORTED_VERSION',
      reason: 'SCHEMA_VERSION',
    });
    expect(precheckItem(scanItem({ principalId: OTHER }), ACTOR)).toEqual({
      result: 'CONFLICT',
      reason: 'PRINCIPAL_MISMATCH',
    });
    expect(precheckItem(scanItem(), ACTOR)).toBeNull();
    const current = {
      id: 'a-1',
      custody_version: 8,
      status: 'in_use',
      barcode: 'BC-1',
    };
    // Captured at version 7, custody moved to 8: stale, never applied as authority.
    expect(revalidateItem(scanItem(), [current], true)).toEqual({
      result: 'STALE_CUSTODY',
      reason: null,
      currentVersion: 8,
    });
    expect(
      revalidateItem(scanItem({ baseVersion: 8 }), [current], true),
    ).toEqual({ result: 'APPLIED', reason: null, currentVersion: 8 });
    expect(
      revalidateItem(
        scanItem({ baseVersion: 8 }),
        [{ ...current, status: 'disposed' }],
        true,
      ),
    ).toMatchObject({ result: 'CONFLICT', reason: 'DISPOSED' });
    expect(
      revalidateItem(scanItem(), [current, { ...current, id: 'a-2' }], true),
    ).toMatchObject({ result: 'CONFLICT', reason: 'AMBIGUOUS_IDENTITY' });
    // The same (device, sequence) replayed is DUPLICATE; reused with a new body, CONFLICT.
    expect(duplicateDecision('d', 'd')).toEqual({
      result: 'DUPLICATE',
      reason: null,
    });
    expect(duplicateDecision('d', 'x')).toEqual({
      result: 'CONFLICT',
      reason: 'SEQUENCE_REUSED',
    });
    // Bounded and secret-free: over 100 items or a credential answers with no effect.
    expect(code(() => assertScanBatchBounds({ items: [] }, 101))).toBe(
      ErrorCode.ASSET_SCAN_BATCH_TOO_LARGE,
    );
    expect(
      code(() =>
        assertScanBatchBounds(
          { items: [{ ...scanItem(), access_token: 't' }] },
          1,
        ),
      ),
    ).toBe(ErrorCode.ASSET_SCAN_PAYLOAD_FORBIDDEN);
    expect(() =>
      assertScanBatchBounds({ items: [scanItem()] }, 1),
    ).not.toThrow();
  });
});
