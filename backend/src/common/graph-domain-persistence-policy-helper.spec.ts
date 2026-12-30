// Clause: INV-VERIFY-003 - every verdict below is asserted so it can fail.
import {
  archivedTenantAllowsEffect,
  authorityFromClientSignal,
  automaticProgressionFrom,
  calendarVersionFor,
  classifyTableScope,
  comparePersistenceContract,
  decideProvisioning,
  displayCurrency,
  evaluateArchiveEdge,
  evaluateReleaseLabel,
  evaluateRestoreEdge,
  evaluateScopedAccess,
  exitKindAfterAllegation,
  findPrivilegeInjection,
  impliedDecisions,
  isOffsetInstant,
  isSameScopeLink,
  namespaceKey,
  parseExactMoney,
  partitionWithdrawal,
  readCivilDate,
  reconcileLifecycleMapping,
  reconcileOnReconnect,
  resolveTenantOverride,
  reviewJsonExtension,
  reviewMigrationTable,
  schoolCivilDay,
  sumExactMoney,
} from './graph-domain-persistence-policy-helper';

const T_A = '00000000-0000-4000-8000-00000000000a';
const T_B = '00000000-0000-4000-8000-00000000000b';
const S1 = '00000000-0000-4000-8000-000000000001';
const S2 = '00000000-0000-4000-8000-000000000002';

describe('graph BPA-DOMAIN-PERSISTENCE D2 policy helper', () => {
  it('BP-BLUEPRINT-0029-001: an illustrative field stays a proposal', () => {
    const verdict = comparePersistenceContract(
      { entity: 'enrolment_exits', fields: ['reason_code', 'exit_mood'] },
      {
        prismaFields: ['reason_code'],
        migrationFields: ['reason_code'],
        dtoFields: ['reason_code'],
      },
    );
    expect(verdict.status).toBe('PROPOSAL');
    expect(verdict.proposalFields).toEqual(['exit_mood']);
    expect(
      comparePersistenceContract({ entity: 'x', fields: ['a'] }, null).status,
    ).toBe('PROPOSAL');
    expect(
      comparePersistenceContract(
        { entity: 'x', fields: ['a'] },
        { prismaFields: ['a'], migrationFields: ['a'], dtoFields: ['a'] },
      ).status,
    ).toBe('IMPLEMENTED');
  });

  it('BP-BLUEPRINT-0030-001: cached authority is ignored on reconnect, intent kept', () => {
    const intent = { op: 'attendance.mark', intent_id: 'i-1' };
    const out = reconcileOnReconnect(
      { roles: ['owner'], settlementState: 'SETTLED' },
      { roles: ['teacher'], settlementState: null },
      intent,
    );
    expect(out.authority).toEqual({
      roles: ['teacher'],
      settlementState: null,
    });
    expect(out.intent).toBe(intent);
    expect(out.revalidate).toBe(true);
  });

  it('BP-BLUEPRINT-0031-001: foreign UUID, null scope and forged class are denied', () => {
    const principal = { tenantId: T_A, organizationIds: [S1] };
    expect(
      evaluateScopedAccess(
        principal,
        { tenantId: T_B, organizationId: S1 },
        true,
      ),
    ).toBe('DENY_OPAQUE');
    expect(
      evaluateScopedAccess(
        principal,
        { tenantId: null, organizationId: S1 },
        true,
      ),
    ).toBe('DENY_OPAQUE');
    expect(
      evaluateScopedAccess(
        principal,
        { tenantId: T_A, organizationId: null },
        true,
      ),
    ).toBe('DENY_OPAQUE');
    expect(
      evaluateScopedAccess(
        principal,
        { tenantId: T_A, organizationId: S1, scopeClass: 'CONTROL_PLANE' },
        true,
      ),
    ).toBe('DENY_OPAQUE');
    expect(
      evaluateScopedAccess(
        principal,
        { tenantId: T_A, organizationId: S1 },
        true,
      ),
    ).toBe('ALLOW');
  });

  it('BP-BLUEPRINT-0032-001: decimal strings round-trip and currencies never mix', () => {
    const a = parseExactMoney({ amount: '0.1000', currency: 'KES' });
    expect(a.amount).toBe('0.1000');
    expect(() => parseExactMoney({ amount: 0.1, currency: 'KES' })).toThrow();
    expect(
      sumExactMoney([a, parseExactMoney({ amount: '0.2', currency: 'KES' })]),
    ).toEqual({ amount: '0.3000', currency: 'KES' });
    expect(sumExactMoney([a, { amount: '1.00', currency: 'UGX' }])).toEqual({
      error: 'CURRENCY_MIX_REJECTED',
    });
    expect(displayCurrency(a, 'NGN')).toBe('KES');
  });

  it('BP-BLUEPRINT-0033-001: civil day survives offsets and DST, instants keep offsets', () => {
    expect(readCivilDate('2026-03-08', -600)).toBe('2026-03-08');
    expect(readCivilDate('2026-03-08', 840)).toBe('2026-03-08');
    // 2026-03-08 07:30Z is 03:30 EDT after the US spring-forward switch.
    expect(
      schoolCivilDay(new Date('2026-03-08T07:30:00Z'), 'America/New_York'),
    ).toBe('2026-03-08');
    expect(
      schoolCivilDay(new Date('2026-03-08T22:30:00Z'), 'Africa/Nairobi'),
    ).toBe('2026-03-09');
    expect(isOffsetInstant('2026-03-08T10:00:00+03:00')).toBe(true);
    expect(isOffsetInstant('2026-03-08T10:00:00')).toBe(false);
    expect(
      calendarVersionFor(
        [
          { version: 1, effectiveFrom: '2026-01-01' },
          { version: 2, effectiveFrom: '2026-06-01' },
        ],
        '2026-03-08',
      )?.version,
    ).toBe(1);
  });

  it('BP-BLUEPRINT-0036-001: namespaces are independent, wrong-scope links rejected', () => {
    expect(namespaceKey('PROVIDER_ACCOUNT', ['m1'], 'ref-1')).not.toBe(
      namespaceKey('PROVIDER_ACCOUNT', ['m2'], 'ref-1'),
    );
    expect(namespaceKey('SCHOOL', [T_A, S1], 'L-1')).not.toBe(
      namespaceKey('SCHOOL', [T_A, S2], 'L-1'),
    );
    expect(() => namespaceKey('SCHOOL', [T_A, ''], 'L-1')).toThrow();
    expect(
      isSameScopeLink(
        { tenantId: T_A, organizationId: S1 },
        { tenantId: T_A, organizationId: S2 },
      ),
    ).toBe(false);
    expect(
      isSameScopeLink(
        { tenantId: T_A, organizationId: S1 },
        { tenantId: T_A, organizationId: S1 },
      ),
    ).toBe(true);
  });

  it('BP-BLUEPRINT-0037-001: migration review fails each missing protection', () => {
    const ok = {
      table: 'enrolment_exits',
      rlsEnabled: true,
      hasUsingPolicy: true,
      hasWithCheckPolicy: true,
      accessPaths: ['tenant_id,enrolment_id'],
      indexedAccessPaths: ['tenant_id,enrolment_id'],
      hasRestorePath: true,
      scope: {
        table: 'enrolment_exits',
        hasTenantId: true,
        hasOrganizationId: true,
      },
    };
    expect(reviewMigrationTable(ok)).toEqual([]);
    expect(reviewMigrationTable({ ...ok, rlsEnabled: false })).toContain(
      'RLS_DISABLED',
    );
    expect(
      reviewMigrationTable({ ...ok, hasWithCheckPolicy: false }),
    ).toContain('WITH_CHECK_MISSING');
    expect(reviewMigrationTable({ ...ok, indexedAccessPaths: [] })).toContain(
      'INDEX_MISSING',
    );
    expect(reviewMigrationTable({ ...ok, hasRestorePath: false })).toContain(
      'RESTORE_PATH_MISSING',
    );
    expect(
      reviewMigrationTable({
        ...ok,
        scope: { table: 't', hasTenantId: false, hasOrganizationId: false },
      }),
    ).toContain('SCOPE_INVALID');
    expect(
      classifyTableScope({
        table: 'tenant_provisioning_intents',
        hasTenantId: false,
        hasOrganizationId: false,
        declaredClass: 'PROVISIONING',
        owner: 'platform-operations',
      }),
    ).toEqual({ ok: true, scopeClass: 'PROVISIONING' });
    expect(
      classifyTableScope({
        table: 't',
        hasTenantId: false,
        hasOrganizationId: false,
        declaredClass: 'CONTROL_PLANE_GLOBAL',
      }),
    ).toEqual({ ok: false, reason: 'UNKNOWN_SCOPE_CLASS' });
  });

  it('BP-JSON-EXTENSION-BOUNDARY-001: status/amount/authority in JSON is rejected', () => {
    const base = {
      column: 'value',
      keys: ['label'],
      schemaVersion: 1,
      hasValidator: true,
      hasIndexOrQueryPlan: true,
      hasMigrationCases: true,
    };
    expect(reviewJsonExtension(base).ok).toBe(true);
    const bad = reviewJsonExtension({
      ...base,
      keys: ['amount', 'status', 'role'],
    });
    expect(bad.ok).toBe(false);
    expect(bad.forbiddenKeys).toEqual(['amount', 'status', 'role']);
    expect(
      reviewJsonExtension({ ...base, hasValidator: false }).reasons,
    ).toContain('VALIDATOR_MISSING');
    expect(
      reviewJsonExtension({ ...base, schemaVersion: null }).reasons,
    ).toContain('UNVERSIONED');
  });

  it('BP-NATIVE-DISTRIBUTION-001: a local green artifact cannot be labelled release-ready', () => {
    expect(evaluateReleaseLabel('RELEASE_READY', ['signing']).allowed).toBe(
      false,
    );
    expect(evaluateReleaseLabel('PRODUCTION_COMPLETE', []).missing).toEqual([
      'signing',
      'domain',
      'provider',
      'legal',
      'activation',
    ]);
    expect(
      evaluateReleaseLabel('RELEASE_READY', [
        'signing',
        'domain',
        'provider',
        'legal',
        'activation',
      ]).allowed,
    ).toBe(true);
    expect(evaluateReleaseLabel('LOCAL_GREEN', []).allowed).toBe(true);
    expect(
      authorityFromClientSignal({ kind: 'certificate', valid: true })
        .grantsAuthority,
    ).toBe(false);
  });

  it('BP-PROGRESSION-WITHDRAW-001: only active memberships close, history retained', () => {
    const { close, retain } = partitionWithdrawal([
      { kind: 'enrolment', id: 'e1', active: true },
      { kind: 'bed', id: 'b1', active: true },
      { kind: 'transport', id: 't1', active: false },
      { kind: 'invoice', id: 'i1', active: true },
      { kind: 'grade', id: 'g1', active: true },
    ]);
    expect(close.map((r) => r.id)).toEqual(['e1', 'b1']);
    expect(retain.map((r) => r.id)).toEqual(['t1', 'i1', 'g1']);
    expect(exitKindAfterAllegation('VOLUNTARY_WITHDRAWAL', true)).toBe(
      'VOLUNTARY_WITHDRAWAL',
    );
    expect(automaticProgressionFrom({ kind: 'score' })).toBeNull();
    expect(
      reconcileLifecycleMapping([
        'promotion',
        'repetition',
        'graduation',
        'withdrawal',
        're-entry',
      ]),
    ).toEqual({
      complete: false,
      missing: ['standing', 'probation', 'deferral'],
    });
    expect(impliedDecisions('graduation')).not.toContain('probation');
  });

  it('BP-TENANT-ARCHIVE-001: ACTIVE cannot be archived, undecided edges refused', () => {
    expect(evaluateArchiveEdge('ACTIVE')).toEqual({
      allowed: false,
      reason: 'FORBIDDEN_EDGE',
    });
    expect(evaluateArchiveEdge('CANCELED')).toEqual({
      allowed: false,
      reason: 'UNDECIDED_EDGE',
    });
    expect(evaluateRestoreEdge('ACTIVE', null)).toEqual({
      allowed: false,
      reason: 'NOT_ARCHIVED',
    });
    expect(evaluateRestoreEdge('ARCHIVED', 'CANCELED')).toEqual({
      allowed: true,
      to: 'CANCELED',
    });
    expect(archivedTenantAllowsEffect('NEW_EFFECT')).toBe(false);
    expect(archivedTenantAllowsEffect('RECONCILE_INITIATED_EFFECT')).toBe(true);
  });

  it('BP-TENANT-CONFIG-VERSION-001: missing scope never selects an override', () => {
    const rows = [
      {
        tenantId: T_A,
        organizationId: S1,
        key: 'k',
        version: 1,
        effectiveFrom: '2026-01-01',
        value: 1,
      },
      {
        tenantId: T_A,
        organizationId: S1,
        key: 'k',
        version: 2,
        effectiveFrom: '2026-06-01',
        value: 2,
      },
    ];
    expect(
      resolveTenantOverride(
        { tenantId: null, organizationId: S1 },
        'k',
        '2026-07-01',
        rows,
      ),
    ).toBeNull();
    expect(
      resolveTenantOverride(
        { tenantId: T_A, organizationId: S1 },
        'k',
        '2026-03-01',
        rows,
      )?.version,
    ).toBe(1);
    expect(
      resolveTenantOverride(
        { tenantId: T_B, organizationId: S1 },
        'k',
        '2026-07-01',
        rows,
      ),
    ).toBeNull();
  });

  it('BP-TENANT-PROVISION-001: one intent, one aggregate, swapped subject refused', () => {
    const incoming = { subjectHash: 'h1', requestDigest: 'd1' };
    expect(decideProvisioning(null, incoming)).toEqual({ action: 'CREATE' });
    expect(
      decideProvisioning({ state: 'COMMITTED', ...incoming }, incoming),
    ).toEqual({ action: 'REPLAY', state: 'COMMITTED' });
    expect(
      decideProvisioning({ state: 'PENDING', ...incoming }, incoming),
    ).toEqual({
      action: 'RESUME',
    });
    expect(
      decideProvisioning(
        { state: 'COMMITTED', ...incoming },
        { subjectHash: 'h2', requestDigest: 'd1' },
      ),
    ).toEqual({ action: 'REFUSE', reason: 'SUBJECT_MISMATCH' });
    expect(
      findPrivilegeInjection({ role: 'owner', country_code: 'KE' }),
    ).toEqual(['role']);
  });
});
