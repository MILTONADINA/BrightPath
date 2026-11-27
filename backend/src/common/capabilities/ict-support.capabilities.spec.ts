import {
  ALL_ICT_CAPABILITIES,
  assertIctCapabilityClosure,
  DENY_ALL_ICT_GRANT_SOURCE,
  ICT_CAPABILITY,
  ICT_CAPABILITY_IMPLIES,
  ICT_EXCLUDED_AUTHORITY,
  ICT_INTEGRATION_CAPABILITIES,
  ICT_OPERATION,
  ICT_ROWS_ADMITTED_BY_FIRST_SCHOOL_PORTAL_V1,
  ICT_SUPPORT_CAPABILITIES,
  isExcludedAuthority,
  isIctCapability,
  resolveIctCapabilityScope,
  scopeCoversLeaf,
  scopeIsEmpty,
  type IctCapability,
  type IctGrantRow,
} from './ict-support.capabilities';

const READ = ICT_CAPABILITY.TICKET_READ;

describe('ICT capability vocabulary', () => {
  it('keeps integration capabilities out of the helpdesk set', () => {
    for (const c of ICT_INTEGRATION_CAPABILITIES) {
      expect(ICT_SUPPORT_CAPABILITIES).not.toContain(c);
    }
    expect(ALL_ICT_CAPABILITIES).toHaveLength(
      ICT_SUPPORT_CAPABILITIES.length + ICT_INTEGRATION_CAPABILITIES.length,
    );
  });
  it('every capability implies exactly itself', () => {
    expect(Array.from(ALL_ICT_CAPABILITIES).length).toBeGreaterThan(0);
    for (const c of ALL_ICT_CAPABILITIES) {
      expect(ICT_CAPABILITY_IMPLIES[c]).toEqual([c]);
    }
  });
  it('admits no ICT row into the first-school profile', () => {
    expect(ICT_ROWS_ADMITTED_BY_FIRST_SCHOOL_PORTAL_V1).toEqual([]);
  });
  it('every operation names a known capability (or null) and a valid contract', () => {
    for (const o of Object.values(ICT_OPERATION)) {
      expect(o.capability === null || isIctCapability(o.capability)).toBe(true);
      expect(['NONE', 'ZERO_OR_ONE']).toContain(o.idempotency);
      expect(Object.isFrozen(o)).toBe(true);
    }
    expect(ICT_OPERATION.TICKET_CREATE.capability).toBeNull();
    expect(ICT_OPERATION.TICKET_LIST.idempotency).toBe('NONE');
    expect(ICT_OPERATION.INTEGRATION_APPLY.idempotency).toBe('ZERO_OR_ONE');
  });
  it('rejects capability-looking wildcards, role labels and non-strings', () => {
    for (const v of [
      'ict.*',
      '*',
      'TECHNICIAN',
      'secret.inspect',
      5,
      null,
      undefined,
    ]) {
      expect(isIctCapability(v)).toBe(false);
    }
    expect(isIctCapability(READ)).toBe(true);
  });
  it('recognises excluded authorities only by exact string', () => {
    for (const a of Object.values(ICT_EXCLUDED_AUTHORITY))
      expect(isExcludedAuthority(a)).toBe(true);
    expect(isExcludedAuthority('secret.*')).toBe(false);
    expect(isExcludedAuthority(42)).toBe(false);
  });
});

describe('assertIctCapabilityClosure', () => {
  it('passes for the shipped closure', () => {
    expect(() => assertIctCapabilityClosure()).not.toThrow();
  });
  it('throws when a capability implies an excluded authority', () => {
    expect(() =>
      assertIctCapabilityClosure({
        [READ]: [READ, ICT_EXCLUDED_AUTHORITY.IMPERSONATION],
      }),
    ).toThrow(/must not imply excluded authority identity.impersonate/);
  });
  it('throws when a capability implies another capability', () => {
    expect(() =>
      assertIctCapabilityClosure({ [READ]: [ICT_CAPABILITY.TICKET_CLOSE] }),
    ).toThrow(/must imply only itself/);
  });
});

describe('resolveIctCapabilityScope', () => {
  const row = (
    capability: string,
    organization_id: string | null,
    tenant_wide?: boolean,
  ): IctGrantRow => ({
    capability,
    organization_id,
    tenant_wide,
  });

  it('collects exact-capability school grants, deduplicated and sorted', () => {
    const scope = resolveIctCapabilityScope(
      [row(READ, 'b'), row(READ, 'a'), row(READ, 'b')],
      READ,
    );
    expect(scope).toEqual({
      capability: READ,
      tenantWide: false,
      organizationIds: ['a', 'b'],
    });
  });
  it('ignores wildcards, role labels, other capabilities and excluded authorities', () => {
    const scope = resolveIctCapabilityScope(
      [
        row('ict.*', 's1'),
        row('*', 's1'),
        row('TECHNICIAN', 's1'),
        row(ICT_EXCLUDED_AUTHORITY.PRODUCTION_ACCESS, 's1'),
        row(ICT_CAPABILITY.TICKET_CLOSE, 's1'),
        null as never,
      ],
      READ,
    );
    expect(scopeIsEmpty(scope)).toBe(true);
  });
  it('treats a bare NULL organization as nothing, never a wildcard', () => {
    expect(
      scopeIsEmpty(resolveIctCapabilityScope([row(READ, null)], READ)),
    ).toBe(true);
    expect(
      scopeIsEmpty(resolveIctCapabilityScope([row(READ, null, false)], READ)),
    ).toBe(true);
  });
  it('requires literal tenant_wide true with null organization', () => {
    const scope = resolveIctCapabilityScope([row(READ, null, true)], READ);
    expect(scope.tenantWide).toBe(true);
    expect(scopeIsEmpty(scope)).toBe(false);
    expect(
      resolveIctCapabilityScope([row(READ, null, 'true' as never)], READ)
        .tenantWide,
    ).toBe(false);
  });
  it('drops empty or non-string organization ids', () => {
    const scope = resolveIctCapabilityScope(
      [row(READ, ''), row(READ, 7 as never)],
      READ,
    );
    expect(scope.organizationIds).toEqual([]);
  });
  it('returns an empty scope for an unknown capability', () => {
    const scope = resolveIctCapabilityScope(
      [row('x.y', 's1', false)],
      'x.y' as IctCapability,
    );
    expect(scope).toEqual({
      capability: 'x.y',
      tenantWide: false,
      organizationIds: [],
    });
  });
});

describe('scopeCoversLeaf', () => {
  const school = {
    capability: READ,
    tenantWide: false,
    organizationIds: ['s1'],
  } as const;
  const tenant = {
    capability: READ,
    tenantWide: true,
    organizationIds: [],
  } as const;
  it('covers only listed leaves for a school scope', () => {
    expect(scopeCoversLeaf(school, 's1')).toBe(true);
    expect(scopeCoversLeaf(school, 's2')).toBe(false);
  });
  it('tenant-wide covers any concrete leaf but never a missing one', () => {
    expect(scopeCoversLeaf(tenant, 's9')).toBe(true);
    expect(scopeCoversLeaf(tenant, null)).toBe(false);
    expect(scopeCoversLeaf(tenant, undefined)).toBe(false);
    expect(scopeCoversLeaf(tenant, '')).toBe(false);
  });
});

describe('DENY_ALL_ICT_GRANT_SOURCE', () => {
  it('is frozen and yields no rows for any actor', async () => {
    expect(Object.isFrozen(DENY_ALL_ICT_GRANT_SOURCE)).toBe(true);
    const rows = await DENY_ALL_ICT_GRANT_SOURCE.listGrants('t1', 'a1');
    expect(rows).toEqual([]);
    expect(Object.isFrozen(rows)).toBe(true);
  });
});
