import {
  findProviderOperationContract,
  LEGACY_PROVIDER_CALLBACK_ENTRY_POINTS,
  PROVIDER_CALLBACK_CATALOGUE,
  providerContractGaps,
  resolveCallbackAdmission,
} from './provider-callback-contract.helper';
import {
  enabledCatalogue,
  PAYMENT_OP,
  RESEND_OP,
} from './provider-callback.spec-helper';

describe('FR-001 provider callback operation catalogue', () => {
  it('FR-001 gives payment and communication callbacks separate identities with complete versioned contracts', () => {
    const classes = PROVIDER_CALLBACK_CATALOGUE.map((c) => [
      c.providerOperation,
      c.callbackClass,
    ]);
    expect(classes).toEqual([
      [RESEND_OP, 'communication'],
      [PAYMENT_OP, 'payment'],
    ]);
    for (const contract of PROVIDER_CALLBACK_CATALOGUE) {
      expect(providerContractGaps(contract)).toEqual([]);
      expect(contract.contractVersion).toBeGreaterThanOrEqual(1);
      expect(contract.canonicalBytes).toContain('body');
    }
  });

  it('FR-001 ships every contract disabled (no provider callback in release 1)', () => {
    expect(PROVIDER_CALLBACK_CATALOGUE.every((c) => c.enabled === false)).toBe(
      true,
    );
    expect(Object.isFrozen(PROVIDER_CALLBACK_CATALOGUE)).toBe(true);
  });

  it('FR-001 reports each missing contract field as a gap', () => {
    const broken = {
      ...PROVIDER_CALLBACK_CATALOGUE[0],
      providerOperation: 'BAD OP',
      contractVersion: 0,
      canonicalBytes: ['header:svix-id'],
      maxActiveKeys: 0,
      replayWindowSeconds: 0,
      payloadMaxBytes: 0,
      routingKeys: [] as unknown as ['provider_account_ref', 'environment'],
      idempotencyKey: 'other' as 'provider_event_id',
      acknowledgement: undefined as never,
      reconciliation: 'apply' as 'record-and-reconcile',
    };
    expect(providerContractGaps(broken)).toEqual([
      'provider_operation',
      'contract_version',
      'canonical_bytes',
      'key_rotation',
      'replay_window',
      'payload_bounds',
      'routing',
      'idempotency',
      'acknowledgement',
      'reconciliation',
    ]);
  });

  it('FR-001 finds only exact, well-formed catalogue operations', () => {
    expect(
      findProviderOperationContract(PROVIDER_CALLBACK_CATALOGUE, RESEND_OP)
        ?.callbackClass,
    ).toBe('communication');
    expect(
      findProviderOperationContract(PROVIDER_CALLBACK_CATALOGUE, '../x'),
    ).toBeUndefined();
    expect(
      findProviderOperationContract(PROVIDER_CALLBACK_CATALOGUE, 'unknown.op'),
    ).toBeUndefined();
  });

  it('FR-001 enumerates the six legacy entry points by name for the route scan (R-1)', () => {
    expect(LEGACY_PROVIDER_CALLBACK_ENTRY_POINTS).toHaveLength(6);
    expect(LEGACY_PROVIDER_CALLBACK_ENTRY_POINTS).toContain(
      'POST /internal/mobile-money/settle',
    );
  });
});

describe('FR-003 public-route metadata is never callback authority', () => {
  const contract = enabledCatalogue()[0];

  it('FR-003 a route marked public is still disabled without contract, row and profile admission', () => {
    expect(
      resolveCallbackAdmission({
        contract,
        contractRowEnabled: false,
        profileAdmits: false,
        routeMarkedPublic: true,
      }),
    ).toBe('disabled');
    expect(
      resolveCallbackAdmission({
        contract,
        contractRowEnabled: true,
        profileAdmits: false,
        routeMarkedPublic: true,
      }),
    ).toBe('disabled');
    expect(
      resolveCallbackAdmission({
        contract: undefined,
        contractRowEnabled: true,
        profileAdmits: true,
        routeMarkedPublic: true,
      }),
    ).toBe('disabled');
    expect(
      resolveCallbackAdmission({
        contract: PROVIDER_CALLBACK_CATALOGUE[0],
        contractRowEnabled: true,
        profileAdmits: true,
        routeMarkedPublic: true,
      }),
    ).toBe('disabled');
  });

  it('FR-003 admission is identical with or without public metadata', () => {
    const base = { contract, contractRowEnabled: true, profileAdmits: true };
    expect(resolveCallbackAdmission({ ...base, routeMarkedPublic: true })).toBe(
      'admitted',
    );
    expect(
      resolveCallbackAdmission({ ...base, routeMarkedPublic: false }),
    ).toBe('admitted');
  });
});
