import {
  classifyTableScope,
  SYSTEM_IDENTITY_EMAIL_TABLES,
  evaluateScopedAccess,
} from './graph-domain-persistence-policy-helper';

describe('system identity email exact table catalogue', () => {
  const facts = {
    hasTenantId: false,
    hasOrganizationId: false,
    declaredClass: 'SYSTEM_IDENTITY_EMAIL',
    owner: 'identity platform',
  };
  it.each(SYSTEM_IDENTITY_EMAIL_TABLES)(
    'classifies %s without widening tenant access',
    (table) => {
      expect(classifyTableScope({ ...facts, table })).toEqual({
        ok: true,
        scopeClass: 'SYSTEM_IDENTITY_EMAIL',
      });
      expect(
        classifyTableScope({ ...facts, table, hasTenantId: true }),
      ).toEqual({ ok: false, reason: 'CLOSED_CLASS_WITH_TENANT_ID' });
      expect(classifyTableScope({ ...facts, table, owner: null })).toEqual({
        ok: false,
        reason: 'CLOSED_CLASS_WITHOUT_OWNER',
      });
    },
  );
  it('refuses unregistered tenantless tables and foreign tenant presentation', () => {
    expect(classifyTableScope({ ...facts, table: 'arbitrary_mail' })).toEqual({
      ok: false,
      reason: 'UNKNOWN_SCOPE_CLASS',
    });
    expect(
      classifyTableScope({
        ...facts,
        table: 'arbitrary_mail',
        declaredClass: null,
      }),
    ).toEqual({ ok: false, reason: 'MISSING_TENANT_WITHOUT_CLOSED_CLASS' });
    expect(
      evaluateScopedAccess(
        { tenantId: 'tenant', organizationIds: [] },
        { tenantId: 'tenant', scopeClass: 'SYSTEM_IDENTITY_EMAIL' },
        false,
      ),
    ).toBe('DENY_OPAQUE');
  });
});
