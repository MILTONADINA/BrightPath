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
      {
        tenantId: 't-1',
        organizationIds: ['org-a', 'org-a'],
        resourceIds: ['s-1'],
      },
      untrustedAll,
      { requireResource: true },
    );
    expect(predicate).toEqual({
      tenant_id: 't-1',
      organization_id: { in: ['org-a'] },
      id: { in: ['s-1'] },
    });
    expect(JSON.stringify(predicate)).not.toMatch(
      /mother|queued|brightpath:|portal/,
    );
  });

  it('BP-BLUEPRINT-0076-001 only server-derived scope can authorize a service-role query; a family label, client guard or deep link cannot', () => {
    const claims = {
      familyLabel: 'guardian',
      clientGuardAllowed: true,
      clientRoute: '/portal/students/s-1',
      deepLink: 'brightpath://students/s-1',
      queuedIdentifier: 'queued-student-s-1',
    };
    // No server-derived scope: every untrusted claim together still denies,
    // whether or not a resource relationship is required.
    expect(() =>
      buildServerScopedPredicate(null, claims, { requireResource: true }),
    ).toThrow(ForbiddenException);
    expect(() =>
      buildServerScopedPredicate(null, claims, { requireResource: false }),
    ).toThrow(ForbiddenException);
    // A tenant with no leaf school grant is never widened to all schools.
    expect(() =>
      buildServerScopedPredicate(
        { tenantId: 't-1', organizationIds: [] },
        claims,
        { requireResource: false },
      ),
    ).toThrow(ForbiddenException);
    // The predicate a service-role query receives carries exactly the scope
    // columns: no label, guard verdict, route or queued identifier becomes one.
    const predicate = buildServerScopedPredicate(
      { tenantId: 't-1', organizationIds: ['org-a'], resourceIds: ['s-1'] },
      claims,
      { requireResource: true },
    );
    expect(Object.keys(predicate).sort()).toEqual([
      'id',
      'organization_id',
      'tenant_id',
    ]);
    expect(JSON.stringify(predicate)).not.toMatch(
      /guardian|platform_admin|queued|brightpath:|clientRoute/,
    );
    // A foreign-tenant row, a sibling leaf and a null leaf are all outside it.
    expect(
      rowWithinPredicate(
        { tenant_id: 't-2', organization_id: 'org-a', id: 's-1' },
        predicate,
      ),
    ).toBe(false);
  });

  it('FR-004: a row outside tenant, leaf or resource is outside the predicate (null leaf is never a wildcard)', () => {
    const predicate = buildServerScopedPredicate(
      { tenantId: 't-1', organizationIds: ['org-a'], resourceIds: ['s-1'] },
      {},
      { requireResource: true },
    );
    const inScope = { tenant_id: 't-1', organization_id: 'org-a', id: 's-1' };
    expect(rowWithinPredicate(inScope, predicate)).toBe(true);
    expect(
      rowWithinPredicate({ ...inScope, tenant_id: 't-2' }, predicate),
    ).toBe(false);
    expect(
      rowWithinPredicate({ ...inScope, organization_id: 'org-b' }, predicate),
    ).toBe(false);
    expect(
      rowWithinPredicate({ ...inScope, organization_id: null }, predicate),
    ).toBe(false);
    expect(rowWithinPredicate({ ...inScope, id: 's-2' }, predicate)).toBe(
      false,
    );
  });
});
