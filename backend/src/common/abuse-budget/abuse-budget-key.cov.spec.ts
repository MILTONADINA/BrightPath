import { opaqueTarget } from './abuse-budget-key.helper';

describe('abuse-budget-key coverage gaps', () => {
  const options = {
    operation: 'auth.recovery.request',
    target: [{ source: 'body' as const, field: 'email' }],
  };

  it('returns null when the source bag is absent or not an object', () => {
    expect(opaqueTarget({ body: undefined }, options)).toBeNull();
    expect(opaqueTarget({ body: 'text' }, options)).toBeNull();
  });

  it('returns null when the named field is neither string nor number', () => {
    expect(opaqueTarget({ body: { email: { a: 1 } } }, options)).toBeNull();
    expect(opaqueTarget({ body: { email: true } }, options)).toBeNull();
  });

  it('hashes numeric values and keeps tenants apart when tenant scoped', () => {
    const scoped = { ...options, tenantScopedTarget: true };
    const a = opaqueTarget(
      { body: { email: 42 }, user: { tenant_id: 't1' } },
      scoped,
    );
    const b = opaqueTarget(
      { body: { email: 42 }, user: { tenant_id: 't2' } },
      scoped,
    );
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(a).not.toBe(b);
  });

  it('returns null when every configured field is empty', () => {
    expect(
      opaqueTarget(
        { body: {} },
        {
          ...options,
          target: [
            { source: 'body', field: 'a' },
            { source: 'query', field: 'b' },
          ],
        },
      ),
    ).toBeNull();
  });
});
