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
  const schoolAdmin = {
    tenantId: 't-1',
    operator: false,
    schoolIds: ['school-a'],
  };

  it('FR-006: direct URL / deep link naming a sibling school is refused without echoing the id', () => {
    try {
      buildAuditSearchWhere(schoolAdmin, { school_id: 'school-b' });
      throw new Error('expected denial');
    } catch (err) {
      expect(err).toBeInstanceOf(ForbiddenException);
      expect(
        JSON.stringify((err as ForbiddenException).getResponse()),
      ).not.toContain('school-b');
    }
  });

  it('FR-006: a modified client sending another tenant_id cannot widen a school administrator', () => {
    const where = buildAuditSearchWhere(schoolAdmin, { tenant_id: 't-2' });
    expect(where.tenant_id).toBe('t-1');
    expect(where.school_id).toBe('school-a');
  });

  it('FR-006: a principal without any school role is denied even when the client guard allowed it', () => {
    expect(() =>
      buildAuditSearchWhere(
        { tenantId: 't-1', operator: false, schoolIds: [] },
        {},
      ),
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
      buildAuditSearchWhere(
        { tenantId: null, operator: false, schoolIds: ['school-a'] },
        {},
      ),
    ).toThrow(ForbiddenException);
  });

  it('BP-BLUEPRINT-0081-001 denies a direct URL, deep link, modified client and forged queued identifier at the server, independently of any client guard', () => {
    // 1. A direct URL or deep link naming a sibling school: refused with 403
    //    and a response that neither echoes the id nor its existence.
    try {
      buildAuditSearchWhere(schoolAdmin, { school_id: 'school-b' });
      throw new Error('expected the server to deny the sibling school');
    } catch (err) {
      expect(err).toBeInstanceOf(ForbiddenException);
      const response = (err as ForbiddenException).getResponse();
      expect((err as ForbiddenException).getStatus()).toBe(403);
      expect(JSON.stringify(response)).not.toContain('school-b');
      expect(JSON.stringify(response)).not.toMatch(
        /exists|found|another school/i,
      );
    }

    // 2. A modified client that sends its own tenant_id cannot widen the
    //    server-derived tenant or drop the school predicate.
    const widened = buildAuditSearchWhere(schoolAdmin, {
      tenant_id: 't-2',
      school_id: 'school-a',
    });
    expect(widened).toMatchObject({ tenant_id: 't-1', school_id: 'school-a' });

    // A principal holding no school role is denied even if the client guard
    // let the request through.
    expect(() =>
      buildAuditSearchWhere(
        { tenantId: 't-1', operator: false, schoolIds: [] },
        {},
      ),
    ).toThrow(ForbiddenException);

    // 3. A stripped or forged session claim (no tenant) is denied outright.
    expect(() =>
      buildAuditSearchWhere(
        { tenantId: null, operator: false, schoolIds: ['school-a'] },
        {},
      ),
    ).toThrow(ForbiddenException);

    // 4. A replayed queued/offline identifier is not a resource relationship.
    expect(() =>
      buildServerScopedPredicate(
        { tenantId: 't-1', organizationIds: ['org-a'], resourceIds: [] },
        {
          queuedIdentifier: 'student-in-school-b',
          clientGuardAllowed: true,
          deepLink: 'brightpath://students/x',
        },
        { requireResource: true },
      ),
    ).toThrow(ForbiddenException);
  });
});
