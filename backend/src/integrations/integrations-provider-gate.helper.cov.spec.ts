import {
  admitPaymentConnectionTest,
  admitSmsConnectionTest,
  custodyOnSave,
  decisionProviderFor,
  hasSecretPlaceholder,
  integrationBinding,
  mpesaEnvironment,
  paymentRailFor,
  productionSafeStatus,
  refuseIntegration,
} from './integrations-provider-gate.helper';

function decisions(kind: 'allow' | 'deny' | 'recon' = 'allow') {
  return {
    evaluate: jest.fn(async () =>
      kind === 'allow'
        ? { kind: 'allow', decision_id: 'dec-1', reconciliation_only: false }
        : kind === 'recon'
          ? { kind: 'allow', decision_id: 'dec-1', reconciliation_only: true }
          : { kind: 'deny', reason: 'no_decision', decision_id: 'dec-1' },
    ),
    invalidateOnChange: jest.fn(async () => 1),
    invalidateAllForProvider: jest.fn(async () => 2),
    status: jest.fn(async () => 'SANDBOX'),
  };
}

function deps(country: string | null, kind?: 'allow' | 'deny' | 'recon') {
  return {
    prisma: {
      tenants: {
        findUnique: jest.fn(async () =>
          country ? { country_code: country } : null,
        ),
      },
    },
    decisions: decisions(kind),
  } as never;
}

const mpesaCreds = {
  business_shortcode: '123456',
  currency: 'KES',
  environment: 'sandbox',
  passkey: 'pw-1',
};

describe('integration provider gate helpers', () => {
  it('maps rails, environments, placeholders and safe status', () => {
    expect(paymentRailFor('mtn_momo', 'x')).toBe('mtn');
    expect(paymentRailFor('other', 'mpesa')).toBe('mpesa');
    expect(paymentRailFor('other', 'email')).toBeNull();
    expect(decisionProviderFor('sms', 'africas_talking')).toBe(
      'africastalking',
    );
    expect(decisionProviderFor('email', 'smtp')).toBeNull();
    expect(mpesaEnvironment({ isSandbox: false })).toBe('live');
    expect(mpesaEnvironment({ is_sandbox: true })).toBe('sandbox');
    expect(mpesaEnvironment({ environment: ' production ' })).toBe('live');
    expect(mpesaEnvironment({})).toBe('sandbox');
    expect(hasSecretPlaceholder({ passkey: ' change-me ' })).toBe(true);
    expect(hasSecretPlaceholder({ passkey: 'real-secret' })).toBe(false);
    expect(productionSafeStatus('ENABLED')).toBe('LIVE_PENDING_RELEASE');
    expect(productionSafeStatus('SANDBOX')).toBe('SANDBOX');
    expect(integrationBinding('sms', 'africastalking', null)).toBeNull();
    expect(
      integrationBinding('mpesa', 'mpesa', { currency: 'KES' }),
    ).toBeNull();
    expect(integrationBinding('sms', 'africastalking', {})).toBeNull();
    expect(
      integrationBinding('sms', 'africastalking', { username: 'school' }),
    ).toMatchObject({
      provider: 'africastalking',
      account_ref: 'school',
      currency: null,
    });
    expect(integrationBinding('email', 'smtp', { username: 'a' })).toBeNull();
    expect(() => refuseIntegration('operation_undefined')).toThrow();
  });

  it('admits a payment connection test only with rail, gate, currency and country', async () => {
    await expect(
      admitPaymentConnectionTest(
        deps('KE'),
        'tenant-a',
        'email',
        'smtp',
        mpesaCreds,
      ),
    ).rejects.toMatchObject({
      response: { details: { reason: 'operation_undefined' } },
    });
    await expect(
      admitPaymentConnectionTest(
        {} as never,
        'tenant-a',
        'mpesa',
        'mpesa',
        mpesaCreds,
      ),
    ).rejects.toMatchObject({
      response: { details: { reason: 'gate_unavailable' } },
    });
    await expect(
      admitPaymentConnectionTest(deps('KE'), 'tenant-a', 'mpesa', 'mpesa', {
        ...mpesaCreds,
        passkey: 'placeholder',
      }),
    ).rejects.toMatchObject({
      response: { details: { reason: 'secret_placeholder' } },
    });
    await expect(
      admitPaymentConnectionTest(deps('KE'), 'tenant-a', 'mpesa', 'mpesa', {
        currency: 'KES',
      }),
    ).rejects.toMatchObject({
      response: { details: { reason: 'account_binding_undefined' } },
    });
    await expect(
      admitPaymentConnectionTest(deps('KE'), 'tenant-a', 'mpesa', 'mpesa', {
        businessShortcode: '123456',
        currency: 'nope',
      }),
    ).rejects.toMatchObject({
      response: { details: { reason: 'currency_missing' } },
    });
    await expect(
      admitPaymentConnectionTest(
        deps(null),
        'tenant-a',
        'mpesa',
        'mpesa',
        mpesaCreds,
      ),
    ).rejects.toMatchObject({
      response: { details: { reason: 'country_missing' } },
    });
    await expect(
      admitPaymentConnectionTest(
        deps('ke', 'deny'),
        'tenant-a',
        'mpesa',
        'mpesa',
        mpesaCreds,
      ),
    ).rejects.toMatchObject({
      response: { details: { reason: 'no_decision' } },
    });
    await expect(
      admitPaymentConnectionTest(
        deps('KE', 'recon'),
        'tenant-a',
        'mpesa',
        'mpesa',
        {
          ...mpesaCreds,
          isSandbox: false,
          environment: 'live',
        },
      ),
    ).rejects.toMatchObject({
      response: { details: { reason: 'reconciliation_only' } },
    });

    const gate = deps('ke');
    const admitted = await admitPaymentConnectionTest(
      gate,
      'tenant-a',
      'mpesa',
      'mpesa',
      mpesaCreds,
    );
    expect(admitted).toMatchObject({
      decision_id: 'dec-1',
      provider_status: 'SANDBOX',
      environment: 'sandbox',
    });
    expect(gate.decisions.evaluate).toHaveBeenCalledWith(
      'tenant-a',
      expect.objectContaining({
        provider: 'mpesa',
        country: 'KE',
        currency: 'KES',
        account_ref: '123456',
      }),
    );
  });

  it('admits an SMS connection test on the official alias only', async () => {
    await expect(
      admitSmsConnectionTest(deps('KE'), 'tenant-a', 'twilio', {
        username: 'school',
      }),
    ).rejects.toMatchObject({
      response: { details: { reason: 'official_path_absent' } },
    });
    await expect(
      admitSmsConnectionTest(deps('KE'), undefined, 'africastalking', {
        username: 'school',
      }),
    ).rejects.toMatchObject({
      response: { details: { reason: 'tenant_missing' } },
    });
    await expect(
      admitSmsConnectionTest({} as never, 'tenant-a', 'africastalking', {
        username: 'school',
      }),
    ).rejects.toMatchObject({
      response: { details: { reason: 'gate_unavailable' } },
    });
    await expect(
      admitSmsConnectionTest(deps('KE'), 'tenant-a', 'africastalking', {
        username: 'todo',
        api_key: 'placeholder',
      }),
    ).rejects.toMatchObject({
      response: { details: { reason: 'secret_placeholder' } },
    });
    await expect(
      admitSmsConnectionTest(deps('KE'), 'tenant-a', 'africastalking', {}),
    ).rejects.toMatchObject({
      response: { details: { reason: 'account_binding_undefined' } },
    });
    await expect(
      admitSmsConnectionTest(deps(''), 'tenant-a', 'africastalking', {
        username: 'school',
      }),
    ).rejects.toMatchObject({
      response: { details: { reason: 'country_missing' } },
    });
    const gate = deps('ZA');
    const admitted = await admitSmsConnectionTest(
      gate,
      'tenant-a',
      'africas_talking',
      { username: 'school' },
    );
    expect(admitted.provider_status).toBe('LIVE_PENDING_RELEASE');
    expect(gate.decisions.evaluate).toHaveBeenCalledWith(
      'tenant-a',
      expect.objectContaining({
        purpose: 'connection_test.admin',
        account_ref: 'school',
        country: 'ZA',
      }),
    );
  });

  it('records custody, invalidates a changed binding, and refuses an ungated type', async () => {
    await expect(
      custodyOnSave(deps('KE'), 'tenant-a', 'email', 'smtp', null, {}),
    ).rejects.toMatchObject({
      response: { details: { reason: 'operation_undefined' } },
    });
    await expect(
      custodyOnSave(
        {} as never,
        'tenant-a',
        'mpesa',
        'mpesa',
        null,
        mpesaCreds,
      ),
    ).rejects.toMatchObject({
      response: { details: { reason: 'gate_unavailable' } },
    });

    const gate = deps('KE', 'deny');
    const saved = await custodyOnSave(
      gate,
      'tenant-a',
      'mpesa',
      'mpesa',
      { ...mpesaCreds, passkey: 'pw-0', currency: 'USD' },
      mpesaCreds,
    );
    expect(saved.report.binding_changed).toEqual(
      expect.arrayContaining(['currency', 'signing_key']),
    );
    expect(saved.report.decisions_invalidated).toBe(1);
    expect(saved.report.operations.every((op) => op.admitted === false)).toBe(
      true,
    );
    expect(saved.enable_admitted).toBe(false);
    expect(gate.decisions.invalidateOnChange).toHaveBeenCalledWith(
      'tenant-a',
      expect.objectContaining({ account_ref: '123456', currency: 'KES' }),
      expect.stringContaining('binding_changed:'),
      expect.any(Date),
    );

    const undefinedBinding = deps('KE');
    const closed = await custodyOnSave(
      undefinedBinding,
      'tenant-a',
      'sms',
      'africastalking',
      { username: 'old' },
      {},
    );
    expect(closed.report.decisions_invalidated).toBe(2);
    expect(
      undefinedBinding.decisions.invalidateAllForProvider,
    ).toHaveBeenCalledWith(
      'tenant-a',
      'africastalking',
      'binding_undefined',
      expect.any(Date),
    );
    expect(closed.enable_admitted).toBe(true);

    const placeholder = deps('KE');
    placeholder.decisions.status.mockResolvedValue('ENABLED');
    const held = await custodyOnSave(
      placeholder,
      'tenant-a',
      'sms',
      'africastalking',
      null,
      {
        username: 'school',
        apiKey: 'dummy',
      },
    );
    expect(held.report.provider_status).toBe('LIVE_PENDING_RELEASE');
    expect(held.enable_admitted).toBe(false);
    expect(held.report.operations).toEqual([]);

    const allow = deps('KE');
    allow.decisions.invalidateOnChange.mockResolvedValue(0);
    allow.decisions.evaluate
      .mockResolvedValueOnce({
        kind: 'allow',
        decision_id: 'dec-1',
        reconciliation_only: false,
      })
      .mockResolvedValueOnce({
        kind: 'allow',
        decision_id: 'dec-2',
        reconciliation_only: true,
      });
    const opened = await custodyOnSave(
      allow,
      'tenant-a',
      'mpesa',
      'mpesa',
      null,
      mpesaCreds,
    );
    expect(opened.report.operations.map((op) => op.reason)).toEqual([
      null,
      'reconciliation_only',
    ]);
    expect(opened.enable_admitted).toBe(true);

    const missingAccount = await custodyOnSave(
      deps('KE'),
      'tenant-a',
      'mpesa',
      'mpesa',
      null,
      {
        currency: 'KES',
      },
    );
    expect(missingAccount.report.operations[0]).toMatchObject({
      admitted: false,
      reason: 'account_binding_undefined',
    });
    const missingCurrency = await custodyOnSave(
      deps('KE'),
      'tenant-a',
      'mpesa',
      'mpesa',
      null,
      {
        shortcode: '123456',
        currency: 'nope',
      },
    );
    expect(missingCurrency.report.operations[0].reason).toBe(
      'currency_missing',
    );
    const missingCountry = await custodyOnSave(
      deps(null),
      'tenant-a',
      'mpesa',
      'mpesa',
      null,
      mpesaCreds,
    );
    expect(missingCountry.report.operations[0].reason).toBe('country_missing');
    const secret = await custodyOnSave(
      deps('KE'),
      'tenant-a',
      'mpesa',
      'mpesa',
      null,
      {
        ...mpesaCreds,
        passkey: 'todo',
      },
    );
    expect(secret.report.operations[0].reason).toBe('secret_placeholder');
    expect(opened.report.revalidation_required).toBe(false);
  });
});
