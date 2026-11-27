import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import {
  assertApplicable,
  assertReviewable,
  ictChangeAuditChanges,
  ictChangeScopeWhere,
  staleBinding,
  stateConflict,
  toIctChangeResponse,
} from './ict-integration-changes.helper';

const when = new Date('2026-04-01T00:00:00.000Z');

function row(over: Record<string, unknown> = {}) {
  return {
    id: 'chg-1',
    organization_id: 'org-test-1',
    service_id: 'svc-1',
    provider_account_ref: 'acct-1',
    environment: 'sandbox',
    configuration_ref: 'cfg-1',
    state: 'proposed',
    proposed_by: 'proposer-1',
    reviewed_by: null,
    reviewed_provider_account_ref: null,
    reviewed_environment: null,
    reviewer_evidence_ref: null,
    reviewed_at: null,
    applied_by: null,
    applied_at: null,
    provider_receipt_ref: null,
    version: 1,
    created_at: when,
    ...over,
  } as never;
}

describe('ict integration change predicates', () => {
  it('scopes by tenant, leaf and optional id, and maps null timestamps', () => {
    expect(
      ictChangeScopeWhere({
        tenantId: 'tenant-test-1',
        organizationIds: ['org-test-1'],
        tenantWide: false,
      } as never),
    ).toMatchObject({
      tenant_id: 'tenant-test-1',
    });
    expect(
      ictChangeScopeWhere(
        {
          tenantId: 'tenant-test-1',
          organizationIds: ['org-test-1'],
          tenantWide: false,
        } as never,
        'chg-1',
      ),
    ).toMatchObject({
      id: 'chg-1',
    });
    const view = toIctChangeResponse(
      row({ reviewed_at: when, applied_at: '2026-04-02T00:00:00.000Z' }),
    );
    expect(view.reviewed_at).toBe(when.toISOString());
    expect(view.applied_at).toBe('2026-04-02T00:00:00.000Z');
    expect(view.created_at).toBe(when.toISOString());
    expect(ictChangeAuditChanges('propose', 'proposed', 1, 'svc-1')).toEqual({
      step: 'propose',
      state: 'proposed',
      version: 1,
      service_id: 'svc-1',
    });
  });

  it('refuses a review that is stale, self-approved, or rebound', () => {
    const dto = {
      version: 1,
      provider_account_ref: 'acct-1',
      environment: 'sandbox',
    } as never;
    expect(() =>
      assertReviewable(row({ version: 2 }), 'reviewer-1', dto),
    ).toThrow(DomainException);
    expect(() => assertReviewable(row(), 'proposer-1', dto)).toThrow(
      DomainException,
    );
    expect(() =>
      assertReviewable(row(), 'reviewer-1', {
        ...dto,
        provider_account_ref: 'other',
      }),
    ).toThrow(DomainException);
    expect(() =>
      assertReviewable(row(), 'reviewer-1', { ...dto, environment: 'prod' }),
    ).toThrow(DomainException);
    expect(() => assertReviewable(row(), 'reviewer-1', dto)).not.toThrow();
    expect(staleBinding('environment').code).toBe(
      ErrorCode.ICT_INTEGRATION_STALE_BINDING,
    );
    expect(stateConflict().code).toBe(ErrorCode.ICT_VERSION_CONFLICT);
  });

  it('refuses apply until an independent review matches the current binding', () => {
    const service = { provider_account_ref: 'acct-1', environment: 'sandbox' };
    expect(() =>
      assertApplicable(row({ state: 'applied' }), service, 1),
    ).toThrow(DomainException);
    expect(() =>
      assertApplicable(
        row({
          state: 'approved',
          reviewed_by: 'proposer-1',
          reviewer_evidence_ref: 'ev',
        }),
        service,
        1,
      ),
    ).toThrow(DomainException);
    const approved = row({
      state: 'approved',
      reviewed_by: 'reviewer-1',
      reviewer_evidence_ref: 'ev-1',
      reviewed_provider_account_ref: 'acct-1',
      reviewed_environment: 'sandbox',
    });
    expect(() => assertApplicable(approved, service, 2)).toThrow(
      DomainException,
    );
    expect(() =>
      assertApplicable(
        approved,
        { provider_account_ref: 'other', environment: 'sandbox' },
        1,
      ),
    ).toThrow(DomainException);
    expect(() =>
      assertApplicable(
        approved,
        { provider_account_ref: 'acct-1', environment: 'prod' },
        1,
      ),
    ).toThrow(DomainException);
    expect(() => assertApplicable(approved, service, 1)).not.toThrow();
  });
});
