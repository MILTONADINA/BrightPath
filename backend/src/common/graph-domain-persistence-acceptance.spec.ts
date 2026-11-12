// BPA-DOMAIN-PERSISTENCE D5 acceptance anchors (features/feature-14-domain-persistence.md).
// Each case names the acceptance criterion it proves; behaviour-level proofs of
// the lifecycle operations live in the row-named specs beside their services.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  archivedTenantAllowsEffect,
  authorityFromClientSignal,
  automaticProgressionFrom,
  calendarVersionFor,
  comparePersistenceContract,
  decideProvisioning,
  evaluateArchiveEdge,
  evaluateReleaseLabel,
  evaluateScopedAccess,
  exitKindAfterAllegation,
  findPrivilegeInjection,
  impliedDecisions,
  isSameScopeLink,
  namespaceKey,
  partitionWithdrawal,
  reconcileLifecycleMapping,
  reconcileOnReconnect,
  resolveTenantOverride,
  reviewJsonExtension,
  schoolCivilDay,
  sumExactMoney,
} from './graph-domain-persistence-policy-helper';

const MIGRATIONS = join(__dirname, '..', '..', '..', 'supabase', 'migrations');
const NEW_TABLES = [
  'tenant_provisioning_intents',
  'tenant_lifecycle_transitions',
  'tenant_config_versions',
  'enrolment_exits',
  'membership_end_events',
  'release_labels',
];

function featureMigration(): string {
  const file = readdirSync(MIGRATIONS).find((name) => /_14_domain_persistence\.sql$/.test(name));
  if (!file) throw new Error('feature 14 migration missing');
  return readFileSync(join(MIGRATIONS, file), 'utf8');
}

describe('graph BPA-DOMAIN-PERSISTENCE D5 acceptance', () => {
  it('BP-BLUEPRINT-0029-AC-001: unsupported illustrative fields stay proposals', () => {
    const verdict = comparePersistenceContract(
      { entity: 'tenant_provisioning_intents', fields: ['state', 'marketing_source'] },
      { prismaFields: ['state'], migrationFields: ['state'], dtoFields: ['state'] },
    );
    expect(verdict).toMatchObject({ status: 'PROPOSAL', proposalFields: ['marketing_source'] });
  });

  it('BP-BLUEPRINT-0030-AC-001: cached authority is revalidated, intent preserved', () => {
    const out = reconcileOnReconnect(
      { roles: ['admin'], settlementState: 'PAID' },
      { roles: [], settlementState: 'UNPAID' },
      { intent_id: 'i' },
    );
    expect(out).toEqual({ authority: { roles: [], settlementState: 'UNPAID' }, intent: { intent_id: 'i' }, revalidate: true });
  });

  it('BP-BLUEPRINT-0031-AC-001: foreign UUID, null scope and forged class denied', () => {
    const p = { tenantId: 'A', organizationIds: ['S1'] };
    expect(evaluateScopedAccess(p, { tenantId: 'B', organizationId: 'S1' }, true)).toBe('DENY_OPAQUE');
    expect(evaluateScopedAccess(p, { tenantId: 'A', organizationId: null }, true)).toBe('DENY_OPAQUE');
    expect(evaluateScopedAccess(p, { tenantId: 'A', organizationId: 'S1', scopeClass: 'PROVISIONING' }, true)).toBe('DENY_OPAQUE');
    // Subject-to-RLS path: every new table denies anon/authenticated directly.
    const sql = featureMigration();
    for (const table of NEW_TABLES) {
      expect(sql).toContain(`CREATE POLICY ${table}_deny_direct ON public.${table}`);
    }
  });

  it('BP-BLUEPRINT-0032-AC-001: decimals round-trip and currencies never mix', () => {
    expect(sumExactMoney([{ amount: '0.0001', currency: 'KES' }, { amount: '0.0002', currency: 'KES' }])).toEqual({ amount: '0.0003', currency: 'KES' });
    expect(sumExactMoney([{ amount: '1', currency: 'KES' }, { amount: '1', currency: 'TZS' }])).toEqual({ error: 'CURRENCY_MIX_REJECTED' });
  });

  it('BP-BLUEPRINT-0033-AC-001: civil day and calendar version survive offsets and DST', () => {
    expect(schoolCivilDay(new Date('2026-10-25T00:30:00Z'), 'Europe/London')).toBe('2026-10-25');
    expect(calendarVersionFor([{ version: 3, effectiveFrom: '2026-09-01' }], '2026-08-31')).toBeNull();
  });

  it('BP-BLUEPRINT-0036-AC-001: independent namespaces, wrong-scope links rejected', () => {
    expect(namespaceKey('PROVIDER_ACCOUNT', ['m1'], 'r')).not.toBe(namespaceKey('PROVIDER_ACCOUNT', ['m2'], 'r'));
    expect(isSameScopeLink({ tenantId: 'A', organizationId: 'S2' }, { tenantId: 'A', organizationId: 'S3' })).toBe(false);
  });

  it('BP-BLUEPRINT-0037-AC-001: every new table ships RLS, WITH CHECK, index and restore path', () => {
    const sql = featureMigration();
    for (const table of NEW_TABLES) {
      expect(sql).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`);
      expect(sql).toMatch(new RegExp(`CREATE (UNIQUE )?INDEX IF NOT EXISTS [a-z_]+\\s+ON public\\.${table}|CONSTRAINT [a-z_]+ UNIQUE`));
    }
    expect(sql.match(/WITH CHECK \(false\)/g)?.length).toBe(NEW_TABLES.length);
    expect(sql).toContain('Restore path:');
    expect(sql).not.toMatch(/\bEXECUTE\b\s+format|\bDO\s+\$/);
  });

  it('BP-JSON-EXTENSION-BOUNDARY-AC-001: status/amount/authority JSON rejected', () => {
    const review = reviewJsonExtension({ column: 'value', keys: ['status', 'amount', 'role'], schemaVersion: 1, hasValidator: true, hasIndexOrQueryPlan: true, hasMigrationCases: true });
    expect(review.ok).toBe(false);
  });

  it('BP-TENANT-CONFIG-VERSION-AC-001: missing tenant scope never selects an override', () => {
    expect(resolveTenantOverride({ tenantId: null, organizationId: 'S1' }, 'k', '2026-01-01', [{ tenantId: 'A', organizationId: 'S1', key: 'k', version: 1, effectiveFrom: '2025-01-01', value: 1 }])).toBeNull();
  });

  it('BP-TENANT-PROVISION-AC-001 / BP-BLUEPRINT-0040-R01 / 0085-R01 / 0467-R01: one aggregate per intent', () => {
    const facts = { state: 'COMMITTED' as const, subjectHash: 'h', requestDigest: 'd' };
    expect(decideProvisioning(facts, { subjectHash: 'h', requestDigest: 'd' })).toEqual({ action: 'REPLAY', state: 'COMMITTED' });
    expect(decideProvisioning(facts, { subjectHash: 'x', requestDigest: 'd' })).toMatchObject({ action: 'REFUSE' });
    expect(findPrivilegeInjection({ owner_user_id: 'u', role: 'owner' })).toEqual(['role', 'owner_user_id']);
    expect(featureMigration()).toContain('uq_tenant_provisioning_live_subject');
  });

  it('BP-BLUEPRINT-0103-R01-AC-001: an interrupted provisioning resumes the same intent', () => {
    expect(decideProvisioning({ state: 'PENDING', subjectHash: 'h', requestDigest: 'd' }, { subjectHash: 'h', requestDigest: 'd' })).toEqual({ action: 'RESUME' });
  });

  it('BP-TENANT-ARCHIVE-AC-001 / BP-BLUEPRINT-0092-R03-AC-001: explicit edges, no new effects', () => {
    expect(evaluateArchiveEdge('ACTIVE')).toMatchObject({ allowed: false });
    expect(archivedTenantAllowsEffect('NEW_EFFECT')).toBe(false);
    expect(archivedTenantAllowsEffect('AUDIT_READ')).toBe(true);
    expect(featureMigration()).toContain("NOT (from_state = 'ACTIVE' AND to_state = 'ARCHIVED')");
  });

  it('BP-PROGRESSION-WITHDRAW-AC-001 / 0034-R01 / 0557: only active memberships close', () => {
    const { close } = partitionWithdrawal([
      { kind: 'enrolment', id: 'e', active: true },
      { kind: 'library_loan', id: 'l', active: true },
      { kind: 'invoice', id: 'i', active: true },
    ]);
    expect(close.map((r) => r.id)).toEqual(['e']);
  });

  it('BP-BLUEPRINT-0210-R04 / 0213-R01 / 0548-R04: no automatic progression, no implied probation', () => {
    expect(automaticProgressionFrom({ kind: 'balance' })).toBeNull();
    expect(exitKindAfterAllegation('VOLUNTARY_WITHDRAWAL', true)).toBe('VOLUNTARY_WITHDRAWAL');
    expect(reconcileLifecycleMapping(['promotion', 'withdrawal']).complete).toBe(false);
    expect(impliedDecisions('repetition')).toEqual([]);
  });

  it('BP-NATIVE-SECURITY-AC-001 / BP-BLUEPRINT-0028-R02-AC-001: no receipt, no release-ready label', () => {
    expect(evaluateReleaseLabel('RELEASE_READY', ['signing', 'domain']).allowed).toBe(false);
    expect(authorityFromClientSignal({ kind: 'device_risk', valid: true })).toEqual({ grantsAuthority: false, grantsTelemetry: false, grantsAvailability: false });
    expect(featureMigration()).toContain('release_labels_receipts_required');
  });
});
