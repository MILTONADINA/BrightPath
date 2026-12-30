import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  AUTHORITY_FIELD_CLASSES,
  describeAuthorityFindings,
  findAuthorityFields,
} from './authority-fields.helper';
import {
  AuthorityFieldGuard,
  AuthorityFieldPolicy,
  AUTHORITY_FIELD_POLICY_KEY,
} from './authority-field.guard';

/** Hostile corpus: every authority class, nested and in arrays. */
const CORPUS: Record<string, unknown>[] = Object.entries(
  AUTHORITY_FIELD_CLASSES,
).flatMap(([, names]) =>
  names.flatMap((n) => [
    { [n]: 'x' },
    { nested: { [n]: 'x' } },
    { items: [{ [n]: 'x' }] },
  ]),
);

describe('FR-002 authority-field rejection rule', () => {
  it('finds every authority field class at any depth', () => {
    for (const body of CORPUS)
      expect(findAuthorityFields(body)).toHaveLength(1);
    expect(findAuthorityFields({ items: [{ role: 'admin' }] })).toEqual([
      { path: 'items[].role', fieldClass: 'role' },
    ]);
  });

  it('rejects prototype-pollution keys even when exempted', () => {
    const body = JSON.parse(
      '{"__proto__":{"isAdmin":true},"a":{"constructor":{"prototype":1}}}',
    );
    expect(
      findAuthorityFields(body, ['__proto__']).map((f) => f.fieldClass),
    ).toEqual(['prototype_pollution', 'prototype_pollution']);
  });

  it('honours a per-endpoint reviewed exemption by exact path only', () => {
    expect(findAuthorityFields({ status: 'present' }, ['status'])).toEqual([]);
    expect(
      findAuthorityFields({ nested: { status: 'x' } }, ['status']),
    ).toHaveLength(1);
  });

  it('ignores scalars and caps pathological depth', () => {
    expect(findAuthorityFields('x')).toEqual([]);
    let deep: Record<string, unknown> = {};
    for (let i = 0; i < 40; i += 1) deep = { a: deep };
    expect(findAuthorityFields(deep)[0].fieldClass).toBe('prototype_pollution');
  });

  it('describes findings by class without values', () => {
    expect(
      describeAuthorityFindings(
        findAuthorityFields({ tenant_id: 'secret-tenant', role: 'x' }),
      ),
    ).toEqual(['tenant_id:tenant', 'role:role']);
  });
});

describe('FR-002 AuthorityFieldGuard', () => {
  const ctx = (body: unknown, type = 'http'): ExecutionContext =>
    ({
      getType: () => type,
      getHandler: () => function handler() {},
      getClass: () => class C {},
      switchToHttp: () => ({ getRequest: () => ({ body }) }),
    }) as unknown as ExecutionContext;

  it('admits legitimate bodies and non-http contexts', () => {
    const guard = new AuthorityFieldGuard(new Reflector());
    expect(guard.canActivate(ctx({ title: 'x', status: 'present' }))).toBe(
      true,
    );
    expect(guard.canActivate(ctx(undefined))).toBe(true);
    expect(guard.canActivate(ctx('text'))).toBe(true);
    expect(guard.canActivate(ctx({ __proto__x: 1 }, 'rpc'))).toBe(true);
  });

  it('always rejects prototype pollution with SECURITY.FIELD.NOT_ALLOWED and no value echo', () => {
    const guard = new AuthorityFieldGuard(new Reflector());
    const body = JSON.parse('{"__proto__":{"role":"super_admin"}}');
    try {
      guard.canActivate(ctx(body));
      throw new Error('expected rejection');
    } catch (e) {
      const res = (
        e as { getResponse: () => { code: string; details: unknown } }
      ).getResponse();
      expect(res.code).toBe('SECURITY.FIELD.NOT_ALLOWED');
      expect(JSON.stringify(res)).not.toContain('super_admin');
    }
  });

  it('enforces the full rule on handlers that opt in, honouring exemptions', () => {
    const reflector = new Reflector();
    jest
      .spyOn(reflector, 'getAllAndOverride')
      .mockReturnValue({ reviewedExemptions: ['status'] });
    const guard = new AuthorityFieldGuard(reflector);
    expect(guard.canActivate(ctx({ status: 'present' }))).toBe(true);
    expect(() => guard.canActivate(ctx({ tenant_id: 't' }))).toThrow(
      'not allowed',
    );
  });

  it('stores the policy as handler metadata', () => {
    class T {
      @AuthorityFieldPolicy({ reviewedExemptions: ['status'] })
      m() {}
    }
    expect(
      Reflect.getMetadata(AUTHORITY_FIELD_POLICY_KEY, T.prototype.m),
    ).toEqual({ reviewedExemptions: ['status'] });
  });
});
