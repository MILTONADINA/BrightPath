import { ForbiddenException } from '@nestjs/common';
import { buildAuditSearchWhere } from '../audit/audit-search.service';
import { buildServerScopedPredicate } from './tenant-isolation.helper';

/**
 * FR-006 (BP-BLUEPRINT-0081-001): bypassing a client route guard by direct
 * URL, deep link, modified client or forged queued identifier is denied by
 * NestJS on its own, with no protected payload. These cases exercise the
 * server predicate the request reaches after the client guard is gone.
 */
describe('FR-006 guard bypass by URL, deep link, modified client or forged queued id is denied by NestJS', () => {
  const schoolAdmin = { tenantId: 't-1', operator: false, schoolIds: ['school-a'] };

  it('FR-006: direct URL / deep link naming a sibling school is refused without echoing the id', () => {
    try {
      buildAuditSearchWhere(schoolAdmin, { school_id: 'school-b' });
      throw new Error('expected denial');
    } catch (err) {
      expect(err).toBeInstanceOf(ForbiddenException);
      expect(JSON.stringify((err as ForbiddenException).getResponse())).not.toContain('school-b');
    }
  });

  it('FR-006: a modified client sending another tenant_id cannot widen a school administrator', () => {
    const where = buildAuditSearchWhere(schoolAdmin, { tenant_id: 't-2' });
    expect(where.tenant_id).toBe('t-1');
    expect(where.school_id).toBe('school-a');
  });

  it('FR-006: a principal without any school role is denied even when the client guard allowed it', () => {
    expect(() =>
      buildAuditSearchWhere({ tenantId: 't-1', operator: false, schoolIds: [] }, {}),
    ).toThrow(ForbiddenException);
  });

  it('FR-006: a forged queued identifier is never a resource relationship', () => {
    expect(() =>
      buildServerScopedPredicate(
        { tenantId: 't-1', organizationIds: ['org-a'], resourceIds: [] },
        { queuedIdentifier: 'student-in-school-b', clientGuardAllowed: true },
        { requireResource: true },
      ),
    ).toThrow(ForbiddenException);
  });

  it('FR-006: a caller without a tenant (stripped JWT claim) is denied', () => {
    expect(() =>
      buildAuditSearchWhere({ tenantId: null, operator: false, schoolIds: ['school-a'] }, {}),
    ).toThrow(ForbiddenException);
  });
});
