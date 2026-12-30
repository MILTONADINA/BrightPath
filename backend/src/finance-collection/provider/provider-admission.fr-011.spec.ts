import { DomainException } from '../../common/errors/domain.exception';
import { financeCollectionRowActivatable } from '../finance-collection-activation.register';
import { ProviderAdapterRegistry } from './provider-adapter.registry';
import {
  findAdmission,
  isAdmissible,
  PROVIDER_OPERATION_ADMISSIONS,
} from './provider-admission.register';
import {
  ProviderAdmissionService,
  PROVIDER_ROW,
} from './provider-admission.service';
import { SandboxProviderAdapter } from './provider-sandbox.adapter';
import {
  ACTOR,
  admission,
  harness,
  intentDto,
  OPERATION,
  signedCallback,
  successEvent,
  TENANT,
} from './provider.spec-harness';

const noEffect = () => Promise.resolve({ kind: 'rejected_no_effect' as const });

/**
 * FR-011 (BP-CAND-0261): every provider operation is admitted separately for
 * a named country, currency, product, version and merchant account, with
 * sandbox/live separation and a disable control. Nothing is admitted today,
 * so every initiation and callback is denied in every environment.
 */
describe('FR-011 provider-operation admission register', () => {
  it('ships an empty register and the provider rows are not activatable', () => {
    expect(PROVIDER_OPERATION_ADMISSIONS).toHaveLength(0);
    expect(Object.isFrozen(PROVIDER_OPERATION_ADMISSIONS)).toBe(true);
    expect(financeCollectionRowActivatable(PROVIDER_ROW.INITIATE)).toBe(false);
    expect(financeCollectionRowActivatable(PROVIDER_ROW.CALLBACK)).toBe(false);
  });

  it('denies initiation with the default register and real row activation', () => {
    const service = new ProviderAdmissionService(
      new ProviderAdapterRegistry([]),
    );
    expect(() =>
      service.require(OPERATION, 'inbound_collection', [PROVIDER_ROW.INITIATE]),
    ).toThrow(DomainException);
  });

  it('denies a fully admitted entry while its requirement row has PENDING cells', async () => {
    const h = harness({ rowsActive: false });
    await expect(
      h.intents.initiate(TENANT, h.scope, ACTOR, 'key-00000001', intentDto()),
    ).rejects.toBeInstanceOf(DomainException);
    expect(h.initiateSpy).not.toHaveBeenCalled();
    expect(h.db.provider_intents.rows).toHaveLength(0);
  });

  it('denies a callback for an unadmitted operation without recording anything', async () => {
    const h = harness({ register: [admission({ disabled: true })] });
    const { raw, headers } = signedCallback(
      successEvent('00000000-0000-4000-8000-000000000000'),
    );
    await expect(
      h.callbacks.receive(OPERATION, raw, headers),
    ).resolves.toBeUndefined();
    expect(h.db.provider_evidence.rows).toHaveLength(0);
  });

  it.each([
    ['disabled', { disabled: true }],
    ['missing approval', { approval_ref: '' }],
    ['missing custody record', { credential_custody_ref: ' ' }],
    ['missing runbook', { runbook_ref: '' }],
    ['missing alert', { alert_ref: '' }],
    ['bad country', { country: 'Kenya' }],
    ['bad currency', { currency: 'kes' }],
    ['an inline key-shaped value', { credential_custody_ref: 'Q'.repeat(48) }],
  ])('refuses an entry with %s', (_label, over) => {
    expect(isAdmissible(admission(over))).toBe(false);
  });

  it('refuses duplicated operation ids as ambiguous', () => {
    expect(
      findAdmission(
        [admission(), admission()],
        OPERATION,
        'inbound_collection',
      ),
    ).toBeUndefined();
    expect(
      findAdmission([admission()], OPERATION, 'inbound_collection'),
    ).toBeDefined();
  });

  it('separates sandbox from live: a sandbox adapter never serves a live admission', () => {
    const adapter = new SandboxProviderAdapter(
      'sandbox',
      Buffer.from('k'),
      noEffect,
    );
    const registry = new ProviderAdapterRegistry([adapter]);
    expect(registry.resolve(admission({ mode: 'live' }))).toBeUndefined();
    expect(registry.resolve(admission({ mode: 'sandbox' }))).toBe(adapter);
  });

  it('refuses an adapter whose callback scheme is a shared-secret token', () => {
    const tokenAdapter = Object.assign(
      new SandboxProviderAdapter('sandbox', Buffer.from('k'), noEffect),
      { callback_scheme: 'shared_secret_token' as const },
    );
    expect(
      new ProviderAdapterRegistry([tokenAdapter]).resolve(admission()),
    ).toBeUndefined();
  });

  it('routes the merchant account from the register, never from the client', async () => {
    const h = harness();
    const res = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000002',
      intentDto(),
    );
    expect(h.db.provider_intents.rows[0].provider_account_ref).toBe(
      admission().merchant_account_ref,
    );
    expect(h.initiateSpy.mock.calls[0][0].admission.merchant_account_ref).toBe(
      admission().merchant_account_ref,
    );
    expect(res.state).not.toBe('settled');
  });

  it('honours the disable control between reservation and dispatch', async () => {
    const h = harness();
    const real = h.admissions.find.bind(h.admissions);
    jest
      .spyOn(h.admissions, 'find')
      .mockImplementationOnce(real) // admission at reservation
      .mockReturnValueOnce(undefined); // disabled before dispatch
    const res = await h.intents.initiate(
      TENANT,
      h.scope,
      ACTOR,
      'key-00000003',
      intentDto(),
    );
    expect(h.initiateSpy).not.toHaveBeenCalled();
    expect(res.state).toBe('failed');
  });

  it('refuses an admitted account of another school', async () => {
    const h = harness();
    const scope = {
      tenantWide: false,
      organizationIds: ['77777777-7777-4777-8777-777777777777'],
    };
    await expect(
      h.intents.initiate(TENANT, scope, ACTOR, 'key-00000004', intentDto()),
    ).rejects.toBeInstanceOf(DomainException);
    expect(h.db.provider_intents.rows).toHaveLength(0);
  });
});
