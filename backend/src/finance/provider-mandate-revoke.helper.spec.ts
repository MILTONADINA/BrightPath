import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  ProviderMandateRevoker,
  supportsMandateRevoke,
} from './provider-mandate-revoke.helper';
import * as store from './provider-operation-store.helper';
import * as policy from '../common/graph-provider-money-messages-identity-policy-helper';
import * as identity from './provider-money-messages-identity.helper';
import * as records from './provider-operation-records.helper';
import * as reservation from './provider-operation-reservation.helper';
import * as dispatch from './provider-operation-dispatch.helper';
import * as canary from '../common/provider-card-canary.helper';

jest.mock('./provider-operation-store.helper');
jest.mock('./provider-money-messages-identity.helper');
jest.mock('./provider-operation-records.helper');
jest.mock('./provider-operation-reservation.helper');
jest.mock('./provider-operation-dispatch.helper');
jest.mock('../common/provider-card-canary.helper');
jest.mock(
  '../common/graph-provider-money-messages-identity-policy-helper',
  () => ({
    canTransition: jest.fn(),
    providerResultMatchesDecision: jest.fn(),
    revalidateBeforeDelayedEffect: jest.fn(),
  }),
);

const m = <T>(f: unknown) => f as jest.Mock & T;

describe('ProviderMandateRevoker', () => {
  const auditCreate = jest.fn();
  const tx = { audit_logs: { create: auditCreate } };
  const prisma = {
    audit_logs: { create: auditCreate },
    $transaction: jest.fn((cb: (t: unknown) => unknown) => cb(tx)),
  };
  const grants = {};
  const actor = {
    userId: 'u1',
    tenantId: 't1',
    scope: { tenantWide: false, organizationIds: ['s1'] },
  } as never;
  const dto = { intent_id: 'rev-1' } as never;
  const intent = {
    id: 'i1',
    tenant_id: 't1',
    organization_id: 's1',
    operation: 'MANDATE',
    state: 'SUCCEEDED',
    decision_id: 'd1',
    account_ref: 'acc',
    currency: 'KES',
  } as never;
  const effect = { id: 'e1' } as never;
  const view = { id: 'i1' } as never;
  const okResult = {
    outcome: 'SUCCEEDED',
    providerRef: 'p',
    accountRef: 'acc',
    currency: 'KES',
  };
  let adapter: { revokeMandate?: jest.Mock };
  let svc: ProviderMandateRevoker;

  beforeEach(() => {
    jest.resetAllMocks();
    prisma.$transaction.mockImplementation((cb: (t: unknown) => unknown) =>
      cb(tx),
    );
    adapter = { revokeMandate: jest.fn().mockResolvedValue(okResult) };
    svc = new ProviderMandateRevoker(
      prisma as never,
      adapter as never,
      grants as never,
    );
    m(store.findScopedIntent).mockResolvedValue(intent);
    m(store.findEffect).mockResolvedValue(effect);
    m(store.loadExactDecisions).mockResolvedValue([]);
    m(store.transitionOperation).mockResolvedValue(true);
    m(policy.canTransition).mockReturnValue(true);
    m(policy.revalidateBeforeDelayedEffect).mockReturnValue({
      outcome: 'allow',
    });
    m(policy.providerResultMatchesDecision).mockReturnValue(true);
    m(canary.containsCardNumberDeep).mockReturnValue(false);
    m(identity.toOperationView).mockReturnValue(view);
    m(identity.denialException).mockImplementation(
      (r: string) =>
        new DomainException(
          ErrorCode.PROVIDER_OPERATION_NOT_FOUND,
          `denied:${r}`,
        ),
    );
  });

  it('supportsMandateRevoke detects the optional seam', () => {
    expect(supportsMandateRevoke({ revokeMandate: () => null } as never)).toBe(
      true,
    );
    expect(supportsMandateRevoke({} as never)).toBe(false);
  });

  it('revokes with a tenant+school scoped lookup and commits transition, release and audit', async () => {
    await expect(svc.revoke(actor, 'i1', dto)).resolves.toBe(view);
    expect(store.findScopedIntent).toHaveBeenCalledWith(
      prisma,
      't1',
      ['s1'],
      'i1',
    );
    expect(identity.assertCapabilityInSchool).toHaveBeenCalledWith(
      actor,
      grants,
      'finance.mandate.revoke',
      's1',
    );
    expect(store.transitionOperation).toHaveBeenCalledWith(
      tx,
      intent,
      effect,
      'REVOKED',
      { actorId: 'u1' },
    );
    expect(records.recordOperationRecordStatus).toHaveBeenCalledWith(
      tx,
      intent,
    );
    expect(reservation.releaseReservation).toHaveBeenCalledWith(tx, intent);
    expect(auditCreate.mock.calls[0][0].data).toMatchObject({
      tenant_id: 't1',
      school_id: 's1',
      action: 'mandate.revoked',
      status: 'REVOKED',
    });
  });

  it('uses tenant-wide scope when actor is tenant wide', async () => {
    const wide = {
      ...(actor as object),
      scope: { tenantWide: true, organizationIds: [] },
    } as never;
    await svc.revoke(wide, 'i1', dto);
    expect(store.findScopedIntent).toHaveBeenCalledWith(
      prisma,
      't1',
      'tenant-wide',
      'i1',
    );
  });

  it('404s for a non-mandate intent', async () => {
    m(store.findScopedIntent).mockResolvedValue({
      ...(intent as object),
      operation: 'PAYOUT',
    });
    await expect(svc.revoke(actor, 'i1', dto)).rejects.toMatchObject({
      code: ErrorCode.PROVIDER_OPERATION_NOT_FOUND,
    });
    expect(identity.assertCapabilityInSchool).not.toHaveBeenCalled();
  });

  it('404s when the effect row is missing', async () => {
    m(store.findEffect).mockResolvedValue(null);
    await expect(svc.revoke(actor, 'i1', dto)).rejects.toBeInstanceOf(
      DomainException,
    );
  });

  it('replays an already REVOKED mandate without effect', async () => {
    m(store.findScopedIntent).mockResolvedValue({
      ...(intent as object),
      state: 'REVOKED',
    });
    await expect(svc.revoke(actor, 'i1', dto)).resolves.toBe(view);
    expect(adapter.revokeMandate).not.toHaveBeenCalled();
  });

  it('409s for a non-revocable state', async () => {
    m(policy.canTransition).mockReturnValue(false);
    await expect(svc.revoke(actor, 'i1', dto)).rejects.toMatchObject({
      code: ErrorCode.PROVIDER_OPERATION_STATE_INVALID,
    });
  });

  it('audits and denies when decision revalidation denies', async () => {
    m(policy.revalidateBeforeDelayedEffect).mockReturnValue({
      outcome: 'deny',
      reason: 'decision_stale',
    });
    await expect(svc.revoke(actor, 'i1', dto)).rejects.toThrow(
      'denied:decision_stale',
    );
    expect(auditCreate.mock.calls[0][0].data).toMatchObject({
      action: 'operation.admission.denied',
      status: 'decision_stale',
    });
    expect(adapter.revokeMandate).not.toHaveBeenCalled();
  });

  it('maps a throttled provider to PROVIDER_THROTTLED', async () => {
    adapter.revokeMandate!.mockResolvedValue({
      ...okResult,
      outcome: 'THROTTLED',
    });
    await expect(svc.revoke(actor, 'i1', dto)).rejects.toMatchObject({
      code: ErrorCode.PROVIDER_THROTTLED,
    });
    expect(auditCreate.mock.calls[0][0].data.status).toBe('THROTTLED');
  });

  it('treats an adapter without the seam as unconfirmed', async () => {
    svc = new ProviderMandateRevoker(
      prisma as never,
      {} as never,
      grants as never,
    );
    await expect(svc.revoke(actor, 'i1', dto)).rejects.toMatchObject({
      code: ErrorCode.PROVIDER_REVOKE_UNCONFIRMED,
    });
    expect(auditCreate.mock.calls[0][0].data.status).toBe('NOT_CONFIRMED');
  });

  it('treats an adapter throw as an unconfirmed timeout', async () => {
    adapter.revokeMandate!.mockRejectedValue(new Error('boom'));
    await expect(svc.revoke(actor, 'i1', dto)).rejects.toMatchObject({
      code: ErrorCode.PROVIDER_REVOKE_UNCONFIRMED,
    });
  });

  it('quarantines on an account mismatch', async () => {
    m(policy.providerResultMatchesDecision).mockReturnValue(false);
    await expect(svc.revoke(actor, 'i1', dto)).rejects.toThrow(
      'denied:provider_account_mismatch',
    );
    expect(auditCreate.mock.calls[0][0].data).toMatchObject({
      action: 'operation.quarantined',
      status: 'REVOKE_MISMATCH',
    });
    expect(store.transitionOperation).not.toHaveBeenCalled();
  });

  it('quarantines when a card number is present and tolerates null accountRef', async () => {
    m(canary.containsCardNumberDeep).mockReturnValue(true);
    adapter.revokeMandate!.mockResolvedValue({ ...okResult, accountRef: null });
    await expect(svc.revoke(actor, 'i1', dto)).rejects.toThrow('denied:');
  });

  it('after a lost race returns the current REVOKED view', async () => {
    m(store.transitionOperation).mockResolvedValue(false);
    const current = { ...(intent as object), state: 'REVOKED' };
    m(store.findScopedIntent)
      .mockResolvedValueOnce(intent)
      .mockResolvedValueOnce(current);
    m(store.findEffect)
      .mockResolvedValueOnce(effect)
      .mockResolvedValueOnce(null);
    await expect(svc.revoke(actor, 'i1', dto)).resolves.toBe(view);
    expect(store.findScopedIntent).toHaveBeenLastCalledWith(
      prisma,
      't1',
      ['s1'],
      'i1',
    );
    expect(identity.toOperationView).toHaveBeenLastCalledWith(current, effect);
  });

  it('after a lost race to a different state raises STATE_INVALID', async () => {
    m(store.transitionOperation).mockResolvedValue(false);
    m(store.findScopedIntent)
      .mockResolvedValueOnce(intent)
      .mockResolvedValueOnce({ ...(intent as object), state: 'FAILED' });
    await expect(svc.revoke(actor, 'i1', dto)).rejects.toMatchObject({
      code: ErrorCode.PROVIDER_OPERATION_STATE_INVALID,
    });
  });

  describe('revokeForEntitlementLapse', () => {
    it('short-circuits for non-mandate or already revoked', async () => {
      await expect(
        svc.revokeForEntitlementLapse(
          { ...(intent as object), operation: 'PAYOUT' } as never,
          effect,
        ),
      ).resolves.toBe('REVOKED');
      await expect(
        svc.revokeForEntitlementLapse(
          { ...(intent as object), state: 'REVOKED' } as never,
          effect,
        ),
      ).resolves.toBe('REVOKED');
    });

    it('is pending when the transition is not allowed', async () => {
      m(policy.canTransition).mockReturnValue(false);
      await expect(svc.revokeForEntitlementLapse(intent, effect)).resolves.toBe(
        'REVOCATION_PENDING',
      );
      expect(adapter.revokeMandate).not.toHaveBeenCalled();
    });

    it('records REVOKED with a null actor on confirmed revoke', async () => {
      await expect(svc.revokeForEntitlementLapse(intent, effect)).resolves.toBe(
        'REVOKED',
      );
      expect(store.transitionOperation).toHaveBeenCalledWith(
        tx,
        intent,
        effect,
        'REVOKED',
        { actorId: null },
      );
      expect(auditCreate.mock.calls[0][0].data).toMatchObject({
        user_id: null,
        status: 'REVOKED',
        changes: { trigger: 'entitlement_lapsed' },
      });
    });

    it('stays pending and audits when unconfirmed', async () => {
      adapter.revokeMandate!.mockResolvedValue({
        ...okResult,
        outcome: 'TIMEOUT_AFTER_SEND',
      });
      await expect(svc.revokeForEntitlementLapse(intent, effect)).resolves.toBe(
        'REVOCATION_PENDING',
      );
      expect(auditCreate.mock.calls[0][0].data.status).toBe(
        'NOT_CONFIRMED:TIMEOUT_AFTER_SEND',
      );
    });

    it('stays pending when the transition race is lost', async () => {
      m(store.transitionOperation).mockResolvedValue(false);
      await expect(svc.revokeForEntitlementLapse(intent, effect)).resolves.toBe(
        'REVOCATION_PENDING',
      );
      expect(auditCreate).not.toHaveBeenCalled();
    });
  });
});
