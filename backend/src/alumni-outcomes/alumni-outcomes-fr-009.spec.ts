/**
 * FR-009 (BP-BLUEPRINT-0730-001): missing or stale wire inputs deny any new
 * effect while reconciliation of a possible prior effect is preserved; chapter
 * or coarse abroad-location consent supplies no wire authority; an unknown
 * country, account or currency denies.
 */
import { ErrorCode } from '../common/errors/error-codes';
import {
  evaluateWirePrerequisites,
  reconciliationOpen,
} from './alumni-wire-prerequisite.helper';
import { AlumniWiresService } from './alumni-wires.service';
import { requestDigest } from './alumni-outcomes-intent.helper';
import { CTX } from './alumni-outcomes.spec-helper';

const NOW = new Date('2026-11-10T00:00:00Z');
const PRE = {
  country_code: 'GB',
  currency: 'GBP',
  account_ownership_ref: 'ACC-1',
  compliance_ref: 'AML-1',
  fees_fx_ref: 'FX-1',
  callback_reconciliation_ref: 'CB-1',
  refund_recovery_ref: 'RF-1',
  verified_at: new Date('2026-10-01T00:00:00Z'),
  valid_until: new Date('2026-11-01T00:00:00Z'),
};

describe('FR-009 wire denial and reconciliation', () => {
  it('unknown country, currency and account each deny', () => {
    expect(
      evaluateWirePrerequisites(
        { country_code: 'XX', currency: 'GBP', account_ref: 'A' },
        null,
        NOW,
      ),
    ).toEqual(expect.arrayContaining(['UNKNOWN_COUNTRY', 'UNKNOWN_ACCOUNT']));
    expect(
      evaluateWirePrerequisites(
        { country_code: 'GB', currency: 'ZZZ', account_ref: 'ACC-1' },
        PRE,
        NOW,
      ),
    ).toContain('UNKNOWN_CURRENCY');
    expect(
      evaluateWirePrerequisites(
        { country_code: 'GB', currency: 'GBP', account_ref: 'OTHER' },
        PRE,
        NOW,
      ),
    ).toContain('UNKNOWN_ACCOUNT');
  });

  it('a stale input denies a new effect', () => {
    expect(
      evaluateWirePrerequisites(
        { country_code: 'GB', currency: 'GBP', account_ref: 'ACC-1' },
        PRE,
        NOW,
      ),
    ).toContain('STALE_PREREQUISITE');
  });

  it('chapter or location consent is refused as wire authority', () => {
    expect(
      evaluateWirePrerequisites(
        {
          country_code: 'GB',
          currency: 'GBP',
          account_ref: 'ACC-1',
          authority_basis: ['chapter:ch-1'],
        },
        PRE,
        NOW,
      ),
    ).toContain('CHAPTER_OR_LOCATION_CONSENT_IS_NOT_WIRE_AUTHORITY');
  });

  it('only an INDETERMINATE attempt keeps reconciliation open', () => {
    expect(reconciliationOpen('INDETERMINATE')).toBe(true);
    expect(reconciliationOpen('DENIED')).toBe(false);
  });

  it('initiation records one DENIED attempt with an audit and answers the typed denial', async () => {
    const tx = {
      alumni_wire_attempts: {
        create: jest.fn().mockImplementation(({ data }) => ({
          id: 'w-1',
          intent_id: data.intent_id,
          state: data.state,
          denial_reasons: data.denial_reasons,
          reconciliation_ref: null,
          request_digest: data.request_digest,
          currency: data.currency,
          amount_minor: data.amount_minor,
        })),
      },
      audit_logs: { create: jest.fn() },
      // FR-018: nothing published for this country and currency.
      alumni_evidence_publications: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    const prisma = {
      alumni_wire_attempts: { findFirst: jest.fn().mockResolvedValue(null) },
      $transaction: jest.fn((fn: (t: typeof tx) => unknown) => fn(tx)),
    };
    const service = new AlumniWiresService(prisma as never);
    await expect(
      service.initiate(CTX, {
        organization_id: 'o-1',
        intent_id: 'i-1',
        country_code: 'GB',
        currency: 'GBP',
        account_ref: 'ACC-1',
        amount_minor: '1000',
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.ALUMNI_WIRE_PREREQUISITE_MISSING,
    });
    expect(tx.alumni_wire_attempts.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: 't-1',
      organization_id: 'o-1',
      state: 'DENIED',
    });
    expect(tx.audit_logs.create.mock.calls[0][0].data.action).toBe(
      'alumni.wire.denied',
    );
  });

  it('a replay of an INDETERMINATE prior attempt returns it for reconciliation, never a new effect', async () => {
    const body = {
      country_code: 'GB',
      currency: 'GBP',
      account_ref: 'ACC-1',
      amount_minor: '1000',
    };
    const prisma = {
      alumni_wire_attempts: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'w-0',
          intent_id: 'i-0',
          state: 'INDETERMINATE',
          denial_reasons: [],
          reconciliation_ref: 'REC-1',
          request_digest: requestDigest(body),
          currency: 'GBP',
          amount_minor: { toString: () => '1000' },
        }),
      },
      alumni_evidence_publications: { findFirst: jest.fn() },
      $transaction: jest.fn(),
    };
    const service = new AlumniWiresService(prisma as never);
    const res = await service.initiate(CTX, {
      organization_id: 'o-1',
      intent_id: 'i-0',
      ...body,
    });
    expect(res).toMatchObject({
      state: 'INDETERMINATE',
      reconciliation_open: true,
      reconciliation_ref: 'REC-1',
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    // FR-018: no prerequisite is looked up, in or out of a transaction.
    expect(
      prisma.alumni_evidence_publications.findFirst,
    ).not.toHaveBeenCalled();
  });
});
