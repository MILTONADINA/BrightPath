import { ProviderAdapterRegistry } from './provider-adapter.registry';
import type { ProviderAdapter } from './provider-adapter.interface';
import type { ProviderOperationAdmission } from './provider-admission.register';

const adapter = (over: Record<string, unknown> = {}) =>
  ({
    adapter_id: 'a1',
    mode: 'sandbox',
    callback_scheme: 'hmac_sha256_raw_body',
    ...over,
  }) as unknown as ProviderAdapter;
const admission = (over: Record<string, unknown> = {}) =>
  ({
    adapter_id: 'a1',
    mode: 'sandbox',
    ...over,
  }) as unknown as ProviderOperationAdmission;

describe('ProviderAdapterRegistry resolution (fail closed)', () => {
  it('resolves nothing when no adapters are wired', () => {
    expect(new ProviderAdapterRegistry().resolve(admission())).toBeUndefined();
    expect(
      new ProviderAdapterRegistry(null).resolve(admission()),
    ).toBeUndefined();
  });

  it('resolves an adapter whose id and mode match and whose scheme is sufficient', () => {
    const a = adapter();
    expect(new ProviderAdapterRegistry([a]).resolve(admission())).toBe(a);
  });

  it('refuses an unknown adapter id and a mode mismatch', () => {
    const reg = new ProviderAdapterRegistry([adapter()]);
    expect(reg.resolve(admission({ adapter_id: 'zzz' }))).toBeUndefined();
    expect(reg.resolve(admission({ mode: 'live' }))).toBeUndefined();
  });

  it('refuses an insufficient callback scheme', () => {
    const reg = new ProviderAdapterRegistry([
      adapter({ callback_scheme: 'shared_secret_token' }),
    ]);
    expect(reg.resolve(admission())).toBeUndefined();
  });

  it('treats a duplicated adapter id as ambiguous and removes every copy', () => {
    const reg = new ProviderAdapterRegistry([
      adapter(),
      adapter(),
      adapter({ adapter_id: 'a2' }),
    ]);
    expect(reg.resolve(admission())).toBeUndefined();
    expect(reg.resolve(admission({ adapter_id: 'a2' }))).toBeDefined();
  });
});
