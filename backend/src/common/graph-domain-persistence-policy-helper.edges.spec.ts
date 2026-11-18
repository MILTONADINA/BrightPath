import {
  ARCHIVE_ALLOWED_FROM,
  TENANT_LIFECYCLE_STATES,
  archivedTenantAllowsEffect,
  calendarVersionFor,
  classifyTableScope,
  decideProvisioning,
  evaluateArchiveEdge,
  evaluateRestoreEdge,
  findPrivilegeInjection,
  isSameScopeLink,
  namespaceKey,
  reconcileOnReconnect,
  resolveTenantOverride,
  type ConfigOverrideRow,
} from './graph-domain-persistence-policy-helper';

describe('classifyTableScope (omission is never a wildcard)', () => {
  const facts = (o: Record<string, unknown> = {}) =>
    ({
      hasTenantId: true,
      hasOrganizationId: false,
      declaredClass: null,
      owner: null,
      ...o,
    }) as Parameters<typeof classifyTableScope>[0];

  it('an undeclared tenant table is TENANT, or SCHOOL when it carries an organization id', () => {
    expect(classifyTableScope(facts())).toEqual({
      ok: true,
      scopeClass: 'TENANT',
    });
    expect(classifyTableScope(facts({ hasOrganizationId: true }))).toEqual({
      ok: true,
      scopeClass: 'SCHOOL',
    });
  });
  it('an unknown declared class is refused whatever else is true', () => {
    expect(
      classifyTableScope(facts({ declaredClass: 'GLOBAL_WILDCARD' })),
    ).toEqual({ ok: false, reason: 'UNKNOWN_SCOPE_CLASS' });
  });
  it('a table without tenant_id needs an approved closed class and an owner', () => {
    expect(classifyTableScope(facts({ hasTenantId: false }))).toEqual({
      ok: false,
      reason: 'MISSING_TENANT_WITHOUT_CLOSED_CLASS',
    });
    expect(
      classifyTableScope(
        facts({ hasTenantId: false, declaredClass: 'TENANT' }),
      ),
    ).toEqual({
      ok: false,
      reason: 'MISSING_TENANT_WITHOUT_CLOSED_CLASS',
    });
    expect(
      classifyTableScope(
        facts({ hasTenantId: false, declaredClass: 'PROVISIONING' }),
      ),
    ).toEqual({
      ok: false,
      reason: 'CLOSED_CLASS_WITHOUT_OWNER',
    });
    expect(
      classifyTableScope(
        facts({
          hasTenantId: false,
          declaredClass: 'CONTROL_PLANE',
          owner: 'platform',
        }),
      ),
    ).toEqual({
      ok: true,
      scopeClass: 'CONTROL_PLANE',
    });
  });
  it('global reference data carries no tenant data at all', () => {
    expect(
      classifyTableScope(
        facts({ declaredClass: 'PLATFORM_CATALOGUE', owner: 'platform' }),
      ),
    ).toEqual({
      ok: false,
      reason: 'CLOSED_CLASS_WITH_TENANT_ID',
    });
    expect(
      classifyTableScope(
        facts({
          hasTenantId: false,
          declaredClass: 'PLATFORM_CATALOGUE',
          owner: 'platform',
        }),
      ),
    ).toEqual({
      ok: true,
      scopeClass: 'PLATFORM_CATALOGUE',
    });
  });
  it('a tenant-keyed closed class (provisioning, control plane) also needs an owner', () => {
    expect(
      classifyTableScope(facts({ declaredClass: 'PROVISIONING' })),
    ).toEqual({ ok: false, reason: 'CLOSED_CLASS_WITHOUT_OWNER' });
    expect(
      classifyTableScope(
        facts({ declaredClass: 'PROVISIONING', owner: 'platform' }),
      ),
    ).toEqual({
      ok: true,
      scopeClass: 'PROVISIONING',
    });
  });
  it('a declared RESOURCE class is honoured', () => {
    expect(classifyTableScope(facts({ declaredClass: 'RESOURCE' }))).toEqual({
      ok: true,
      scopeClass: 'RESOURCE',
    });
  });
});

describe('namespaceKey and isSameScopeLink', () => {
  it('namespaces include every scope part so equal values never collide across scopes', () => {
    expect(namespaceKey('SCHOOL', ['t1', 's1'], 'ADM-1')).not.toBe(
      namespaceKey('SCHOOL', ['t1', 's2'], 'ADM-1'),
    );
    expect(namespaceKey('TENANT', ['t1'], 'x')).toBe('TENANT\u001ft1\u001fx');
  });
  it('refuses an empty or incomplete scope', () => {
    expect(() => namespaceKey('TENANT', [], 'x')).toThrow(
      'namespace scope must be complete',
    );
    expect(() => namespaceKey('SCHOOL', ['t1', ''], 'x')).toThrow(
      'namespace scope must be complete',
    );
  });
  it('a link stays inside tenant and school; two tenant-level rows link, mixed levels do not', () => {
    expect(isSameScopeLink({ tenantId: 't1' }, { tenantId: 't1' })).toBe(true);
    expect(
      isSameScopeLink(
        { tenantId: 't1', organizationId: null },
        { tenantId: 't1', organizationId: undefined },
      ),
    ).toBe(true);
    expect(
      isSameScopeLink(
        { tenantId: 't1', organizationId: 's1' },
        { tenantId: 't1', organizationId: 's1' },
      ),
    ).toBe(true);
    expect(
      isSameScopeLink(
        { tenantId: 't1', organizationId: 's1' },
        { tenantId: 't1', organizationId: 's2' },
      ),
    ).toBe(false);
    expect(
      isSameScopeLink(
        { tenantId: 't1', organizationId: 's1' },
        { tenantId: 't1' },
      ),
    ).toBe(false);
    expect(
      isSameScopeLink(
        { tenantId: 't1' },
        { tenantId: 't1', organizationId: 's1' },
      ),
    ).toBe(false);
    expect(isSameScopeLink({ tenantId: 't1' }, { tenantId: 't2' })).toBe(false);
  });
});

describe('calendarVersionFor (history keeps the calendar in force then)', () => {
  const versions = [
    { version: 2, effectiveFrom: '2026-03-01' },
    { version: 1, effectiveFrom: '2026-01-01' },
    { version: 4, effectiveFrom: '2026-03-01' },
    { version: 3, effectiveFrom: '2026-03-01' },
    { version: 5, effectiveFrom: '2026-09-01' },
  ];
  it('picks the latest effective on or before the civil day, regardless of input order', () => {
    expect(calendarVersionFor(versions, '2026-01-01')?.version).toBe(1);
    expect(calendarVersionFor(versions, '2026-02-28')?.version).toBe(1);
    expect(calendarVersionFor(versions, '2026-08-31')?.version).toBe(4);
    expect(calendarVersionFor(versions, '2030-01-01')?.version).toBe(5);
  });
  it('is null before any version and does not mutate its input', () => {
    const copy = versions.map((v) => ({ ...v }));
    expect(calendarVersionFor(versions, '2025-12-31')).toBeNull();
    expect(calendarVersionFor([], '2026-01-01')).toBeNull();
    expect(versions).toEqual(copy);
  });
});

describe('local data is never authority', () => {
  it('on reconnect the server state wins, the queued intent is kept, and the roles are copied', () => {
    const server = { roles: ['teacher'], settlementState: 'OPEN' };
    const out = reconcileOnReconnect(
      { roles: ['admin'], settlementState: 'SETTLED' },
      server,
      { op: 'x' },
    );
    expect(out).toEqual({
      authority: { roles: ['teacher'], settlementState: 'OPEN' },
      intent: { op: 'x' },
      revalidate: true,
    });
    expect(out.authority.roles).not.toBe(server.roles);
  });
});

describe('resolveTenantOverride', () => {
  const row = (o: Partial<ConfigOverrideRow>): ConfigOverrideRow => ({
    tenantId: 't1',
    organizationId: 's1',
    key: 'grading.scale',
    version: 1,
    effectiveFrom: '2026-01-01',
    value: 'a',
    ...o,
  });
  const scope = { tenantId: 't1', organizationId: 's1' };
  it('missing tenant or school scope never selects an override', () => {
    expect(
      resolveTenantOverride(
        { tenantId: null, organizationId: 's1' },
        'k',
        '2026-06-01',
        [row({})],
      ),
    ).toBeNull();
    expect(
      resolveTenantOverride(
        { tenantId: 't1', organizationId: null },
        'k',
        '2026-06-01',
        [row({})],
      ),
    ).toBeNull();
  });
  it('only the same tenant, school and key count, effective on the civil day; the highest version wins', () => {
    const rows = [
      row({ version: 1 }),
      row({ version: 3, value: 'c' }),
      row({ version: 2, value: 'b' }),
      row({ version: 9, tenantId: 't2' }),
      row({ version: 9, organizationId: 's2' }),
      row({ version: 9, key: 'other' }),
      row({ version: 9, effectiveFrom: '2026-12-01' }),
    ];
    expect(
      resolveTenantOverride(scope, 'grading.scale', '2026-06-01', rows),
    ).toMatchObject({ version: 3, value: 'c' });
    expect(
      resolveTenantOverride(scope, 'grading.scale', '2025-06-01', rows),
    ).toBeNull();
    expect(
      resolveTenantOverride(scope, 'absent', '2026-06-01', rows),
    ).toBeNull();
  });
});

describe('tenant lifecycle edges', () => {
  it('archive is never allowed today: ACTIVE and ARCHIVED are forbidden, everything else undecided', () => {
    expect(ARCHIVE_ALLOWED_FROM).toEqual([]);
    expect(evaluateArchiveEdge('ACTIVE')).toEqual({
      allowed: false,
      reason: 'FORBIDDEN_EDGE',
    });
    expect(evaluateArchiveEdge('ARCHIVED')).toEqual({
      allowed: false,
      reason: 'FORBIDDEN_EDGE',
    });
    expect(evaluateArchiveEdge(null)).toEqual({
      allowed: false,
      reason: 'UNDECIDED_EDGE',
    });
    for (const s of TENANT_LIFECYCLE_STATES.filter(
      (x) => x !== 'ACTIVE' && x !== 'ARCHIVED',
    )) {
      expect(evaluateArchiveEdge(s)).toEqual({
        allowed: false,
        reason: 'UNDECIDED_EDGE',
      });
    }
  });
  it('restore applies only to an archived tenant and returns it to its archived-from state', () => {
    expect(evaluateRestoreEdge('ARCHIVED', 'SUSPENDED')).toEqual({
      allowed: true,
      to: 'SUSPENDED',
    });
    expect(evaluateRestoreEdge('ARCHIVED', null)).toEqual({
      allowed: false,
      reason: 'NOT_ARCHIVED',
    });
    expect(evaluateRestoreEdge('ACTIVE', 'SUSPENDED')).toEqual({
      allowed: false,
      reason: 'NOT_ARCHIVED',
    });
    expect(evaluateRestoreEdge(null, 'SUSPENDED')).toEqual({
      allowed: false,
      reason: 'NOT_ARCHIVED',
    });
  });
  it('an archived tenant stops new effects but keeps recovery and audit readable', () => {
    expect(archivedTenantAllowsEffect('NEW_EFFECT')).toBe(false);
    expect(archivedTenantAllowsEffect('RECONCILE_INITIATED_EFFECT')).toBe(true);
    expect(archivedTenantAllowsEffect('AUDIT_READ')).toBe(true);
  });
});

describe('tenant provisioning', () => {
  const incoming = { subjectHash: 's', requestDigest: 'r' };
  it('a new intent creates', () => {
    expect(decideProvisioning(null, incoming)).toEqual({ action: 'CREATE' });
  });
  it('a swapped subject or changed request under the same intent is refused, subject first', () => {
    const e = {
      state: 'COMMITTED' as const,
      subjectHash: 's',
      requestDigest: 'r',
    };
    expect(
      decideProvisioning(
        { ...e, subjectHash: 'x', requestDigest: 'y' },
        incoming,
      ),
    ).toEqual({ action: 'REFUSE', reason: 'SUBJECT_MISMATCH' });
    expect(decideProvisioning({ ...e, requestDigest: 'y' }, incoming)).toEqual({
      action: 'REFUSE',
      reason: 'REQUEST_MISMATCH',
    });
  });
  it('a committed intent replays; unfinished intents resume the same aggregate', () => {
    expect(
      decideProvisioning(
        { state: 'COMMITTED', subjectHash: 's', requestDigest: 'r' },
        incoming,
      ),
    ).toEqual({
      action: 'REPLAY',
      state: 'COMMITTED',
    });
    for (const state of ['PENDING', 'ABANDONED', 'FAILED'] as const) {
      expect(
        decideProvisioning(
          { state, subjectHash: 's', requestDigest: 'r' },
          incoming,
        ),
      ).toEqual({ action: 'RESUME' });
    }
  });
  it('caller-supplied privilege keys are reported, however they are valued', () => {
    expect(
      findPrivilegeInjection({
        name: 'School',
        role: 'admin',
        tenant_id: null,
        trial: false,
      }),
    ).toEqual(['role', 'tenant_id', 'trial']);
    expect(findPrivilegeInjection({ name: 'School' })).toEqual([]);
    expect(findPrivilegeInjection({ owner_user_id: undefined })).toEqual([
      'owner_user_id',
    ]);
  });
});
