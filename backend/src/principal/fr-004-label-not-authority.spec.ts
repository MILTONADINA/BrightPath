import { ForbiddenException } from '@nestjs/common';
import {
  buildServerScopedPredicate,
  rowWithinPredicate,
} from './tenant-isolation.helper';

describe('FR-004 a family label or client guard never authorizes a service-role query', () => {
  const untrustedAll = {
    familyLabel: 'mother',
    clientGuardAllowed: true,
    clientRoute: '/portal/students/123',
    deepLink: 'brightpath://students/123',
    queuedIdentifier: 'queued-student-123',
  };

  it('FR-004: with no server-derived scope, label + client guard + deep link are denied', () => {
    expect(() =>
      buildServerScopedPredicate(null, untrustedAll, { requireResource: true }),
    ).toThrow(ForbiddenException);
  });

  it('FR-004: a tenant without a leaf school grant is denied, never widened to all schools', () => {
    expect(() =>
      buildServerScopedPredicate(
        { tenantId: 't-1', organizationIds: [] },
        untrustedAll,
        { requireResource: false },
      ),
    ).toThrow(ForbiddenException);
  });

  it('FR-004: a resource-scoped path with no proven relationship is denied despite the family label', () => {
    expect(() =>
      buildServerScopedPredicate(
        { tenantId: 't-1', organizationIds: ['org-a'] },
        untrustedAll,
        { requireResource: true },
      ),
    ).toThrow(ForbiddenException);
  });

  it('FR-004: the predicate is built only from server-derived scope; untrusted claims never appear in it', () => {
    const predicate = buildServerScopedPredicate(
      { tenantId: 't-1', organizationIds: ['org-a', 'org-a'], resourceIds: ['s-1'] },
      untrustedAll,
      { requireResource: true },
    );
    expect(predicate).toEqual({
      tenant_id: 't-1',
      organization_id: { in: ['org-a'] },
      id: { in: ['s-1'] },
    });
    expect(JSON.stringify(predicate)).not.toMatch(/mother|queued|brightpath:|portal/);
  });

  it('FR-004: a row outside tenant, leaf or resource is outside the predicate (null leaf is never a wildcard)', () => {
    const predicate = buildServerScopedPredicate(
      { tenantId: 't-1', organizationIds: ['org-a'], resourceIds: ['s-1'] },
      {},
      { requireResource: true },
    );
    const inScope = { tenant_id: 't-1', organization_id: 'org-a', id: 's-1' };
    expect(rowWithinPredicate(inScope, predicate)).toBe(true);
    expect(rowWithinPredicate({ ...inScope, tenant_id: 't-2' }, predicate)).toBe(false);
    expect(rowWithinPredicate({ ...inScope, organization_id: 'org-b' }, predicate)).toBe(false);
    expect(rowWithinPredicate({ ...inScope, organization_id: null }, predicate)).toBe(false);
    expect(rowWithinPredicate({ ...inScope, id: 's-2' }, predicate)).toBe(false);
  });
});
