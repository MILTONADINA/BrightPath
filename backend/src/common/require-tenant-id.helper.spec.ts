import { ForbiddenException } from '@nestjs/common';
import { requireTenantId } from './require-tenant-id.helper';

describe('requireTenantId', () => {
  it.each([undefined, null, ''])('rejects %p with 403', (value) => {
    expect(() => requireTenantId(value)).toThrow(ForbiddenException);
    expect(() => requireTenantId(value)).toThrow('Tenant context required');
  });

  it('returns a present tenant unchanged', () => {
    expect(requireTenantId('t-1')).toBe('t-1');
  });
});
