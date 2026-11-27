import { Prisma } from '@prisma/client';
import { ErrorCode } from '../common/errors/error-codes';
import {
  listDirectSchoolLeaves,
  listRootSchoolPairs,
  validateTenantTopology,
  type TopologyOrganization,
} from './tenant-group-topology.helper';
import { createProvisioningIntent } from './tenant-provisioning-intent.helper';
import {
  TENANT_CONFIG_KEY_REGISTRY,
  tenantConfigDefinition,
  tenantConfigValueValid,
} from './tenant-config-registry.helper';
import { parseCivilDay } from './school-calendar-read.helper';

const org = (
  id: string,
  kind: 'GROUP' | 'SCHOOL',
  parent: string | null = null,
  tenant = 't',
): TopologyOrganization => ({
  id,
  kind,
  parent_organization_id: parent,
  tenant_id: tenant,
});
const pair = (school: string, leaf: string, tenant = 't') => ({
  school_id: school,
  organization_id: leaf,
  tenant_id: tenant,
});

describe('validateTenantTopology rejections', () => {
  const group = org('g', 'GROUP');
  const leafA = org('a', 'SCHOOL', 'g');
  const base = {
    tenantId: 't',
    topology: 'GROUP' as const,
    rootId: 'g',
    organizations: [group, leafA],
    pairs: [pair('s1', 'a')],
  };

  it('accepts a group with one paired leaf', () => {
    expect(validateTenantTopology(base)).toEqual({ ok: true, leafIds: ['a'] });
  });
  it('rejects a missing root, cross-tenant org, non-top-level or wrong-kind root', () => {
    expect(validateTenantTopology({ ...base, rootId: 'zz' })).toEqual({
      ok: false,
      reason: 'ROOT_MISSING',
    });
    expect(
      validateTenantTopology({
        ...base,
        organizations: [group, org('a', 'SCHOOL', 'g', 'other')],
      }),
    ).toEqual({ ok: false, reason: 'CROSS_TENANT_ORGANIZATION' });
    expect(
      validateTenantTopology({
        ...base,
        organizations: [org('g', 'GROUP', 'x'), leafA],
      }),
    ).toEqual({ ok: false, reason: 'ROOT_NOT_TOP_LEVEL' });
    expect(validateTenantTopology({ ...base, topology: 'STANDALONE' })).toEqual(
      { ok: false, reason: 'ROOT_KIND_MISMATCH' },
    );
  });
  it('rejects a standalone with extra organizations and a leaf that is not a direct child', () => {
    expect(
      validateTenantTopology({
        ...base,
        topology: 'STANDALONE',
        rootId: 'r',
        organizations: [org('r', 'SCHOOL'), org('x', 'SCHOOL', 'r')],
        pairs: [],
      }),
    ).toEqual({
      ok: false,
      reason: 'LEAF_NOT_DIRECT_CHILD',
    });
    expect(
      validateTenantTopology({
        ...base,
        organizations: [group, org('a', 'GROUP', 'g')],
      }),
    ).toEqual({ ok: false, reason: 'NESTED_GROUP' });
    expect(
      validateTenantTopology({
        ...base,
        organizations: [group, org('a', 'SCHOOL', 'z')],
      }),
    ).toEqual({ ok: false, reason: 'LEAF_NOT_DIRECT_CHILD' });
  });
  it('rejects pair defects', () => {
    expect(
      validateTenantTopology({ ...base, pairs: [pair('s1', 'nope')] }),
    ).toEqual({ ok: false, reason: 'UNKNOWN_PAIR_ORGANIZATION' });
    expect(
      validateTenantTopology({ ...base, pairs: [pair('s1', 'a', 'other')] }),
    ).toEqual({ ok: false, reason: 'CROSS_TENANT_PAIR' });
    expect(
      validateTenantTopology({ ...base, pairs: [pair('s1', 'g')] }),
    ).toEqual({ ok: false, reason: 'GROUP_ROOT_AS_LEAF' });
    expect(
      validateTenantTopology({
        ...base,
        pairs: [pair('s1', 'a'), pair('s2', 'a')],
      }),
    ).toEqual({ ok: false, reason: 'DUPLICATE_LEAF_PAIR' });
    const b = org('b', 'SCHOOL', 'g');
    expect(
      validateTenantTopology({
        ...base,
        organizations: [group, leafA, b],
        pairs: [pair('s1', 'a'), pair('s1', 'b')],
      }),
    ).toEqual({ ok: false, reason: 'DUPLICATE_SCHOOL_PAIR' });
    expect(
      validateTenantTopology({
        ...base,
        organizations: [group, leafA, b],
        pairs: [pair('s1', 'a')],
      }),
    ).toEqual({ ok: false, reason: 'UNPAIRED_LEAF' });
  });
  it('rejects a group with no school leaf', () => {
    expect(
      validateTenantTopology({ ...base, organizations: [group], pairs: [] }),
    ).toEqual({ ok: false, reason: 'NO_LEAF' });
  });
  it('lists leaves and pairs only for a known root of the same tenant', () => {
    expect(listDirectSchoolLeaves('missing', [group])).toEqual([]);
    expect(listRootSchoolPairs('missing', [group], [])).toEqual([]);
    expect(
      listRootSchoolPairs(
        'g',
        [group, leafA],
        [pair('s1', 'a'), pair('s2', 'a', 'other'), pair('s3', 'zz')],
      ),
    ).toEqual([pair('s1', 'a')]);
  });
});

describe('createProvisioningIntent', () => {
  const args = {
    dto: { intent_id: 'i', topology: 'GROUP' } as never,
    subjectHash: 'h',
    digest: 'd',
    operatorId: 'op',
    now: new Date('2026-01-01T00:00:00Z'),
  };
  const mk = (create: jest.Mock, existing: unknown) => ({
    tenant_provisioning_intents: {
      create,
      findUnique: jest.fn().mockResolvedValue(existing),
    },
  });
  const unique = new Prisma.PrismaClientKnownRequestError('dup', {
    code: 'P2002',
    clientVersion: 'x',
  });

  it('rethrows non-unique insert failures', async () => {
    const boom = new Error('boom');
    await expect(
      createProvisioningIntent(
        mk(jest.fn().mockRejectedValue(boom), null) as never,
        args,
      ),
    ).rejects.toBe(boom);
  });

  it('re-reads the winner after a unique race and returns it when subject and digest match', async () => {
    const row = { provider_subject_hash: 'h', request_digest: 'd' };
    const db = mk(jest.fn().mockRejectedValue(unique), row);
    expect(await createProvisioningIntent(db as never, args)).toBe(row);
    expect(
      db.tenant_provisioning_intents.findUnique.mock.calls[0][0].where,
    ).toEqual({ intent_id: 'i' });
  });

  it('refuses a different subject, a missing row and a reused intent', async () => {
    const racing = jest.fn().mockRejectedValue(unique);
    await expect(
      createProvisioningIntent(
        mk(racing, {
          provider_subject_hash: 'other',
          request_digest: 'd',
        }) as never,
        args,
      ),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.TENANT_PROVISION_SUBJECT_CONFLICT },
    });
    await expect(
      createProvisioningIntent(mk(racing, null) as never, args),
    ).rejects.toMatchObject({
      response: { code: ErrorCode.TENANT_PROVISION_SUBJECT_CONFLICT },
    });
    await expect(
      createProvisioningIntent(
        mk(racing, {
          provider_subject_hash: 'h',
          request_digest: 'other',
        }) as never,
        args,
      ),
    ).rejects.toMatchObject({ status: 409 });
  });

  it('creates a PENDING intent with a 24h lease', async () => {
    const create = jest.fn().mockResolvedValue({});
    const db = mk(create, { provider_subject_hash: 'h', request_digest: 'd' });
    await createProvisioningIntent(db as never, args);
    expect(create.mock.calls[0][0].data).toMatchObject({
      intent_id: 'i',
      state: 'PENDING',
      operator_id: 'op',
      expires_at: new Date('2026-01-02T00:00:00Z'),
    });
  });
});

describe('tenant config registry with a registered key', () => {
  const registry = TENANT_CONFIG_KEY_REGISTRY as Record<string, unknown>;
  afterEach(() => {
    delete registry['test.key'];
    delete registry['bad.key'];
  });

  it('resolves a registered key that respects the JSON boundary and rejects unknown ones', () => {
    expect(tenantConfigDefinition('test.key')).toBeNull();
    const def = {
      schemaVersion: 1,
      keys: ['name'],
      validate: (v: unknown) => !!v,
    };
    registry['test.key'] = def;
    expect(tenantConfigDefinition('test.key')).toBe(def);
    expect(tenantConfigDefinition('toString')).toBeNull();
  });

  it('refuses a registered key whose extension is unversioned or carries forbidden keys', () => {
    registry['bad.key'] = {
      schemaVersion: 0,
      keys: ['name'],
      validate: () => true,
    };
    expect(tenantConfigDefinition('bad.key')).toBeNull();
  });

  it('validates the value own keys then the definition validator', () => {
    const def = {
      schemaVersion: 1,
      keys: ['name'],
      validate: (v: unknown) => v !== null,
    };
    expect(tenantConfigValueValid(def, { name: 'x' })).toBe(true);
    expect(tenantConfigValueValid(def, { name: 'x', extra: 1 })).toBe(false);
    expect(tenantConfigValueValid(def, ['a'])).toBe(true);
    expect(tenantConfigValueValid(def, null)).toBe(false);
  });
});

describe('parseCivilDay', () => {
  it('rejects non-dates and impossible days', () => {
    expect(parseCivilDay('2026-13-45')).toBeNull();
    expect(parseCivilDay('2026-02-30')).toBeNull();
    expect(parseCivilDay('26-1-1')).toBeNull();
    expect(parseCivilDay('2026-02-28')).toEqual(
      new Date('2026-02-28T00:00:00.000Z'),
    );
  });
});
