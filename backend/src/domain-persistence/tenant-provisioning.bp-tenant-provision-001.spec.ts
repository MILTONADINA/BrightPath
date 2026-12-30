import { Prisma } from '@prisma/client';
import { lockingTx } from '../auth/role-grants/platform-account-lock.spec-helper';
import {
  isDutyRuleRead,
  pairWithin,
} from '../auth/duty-conflicts/duty-reads.spec-helper';
import { ErrorCode } from '../common/errors/error-codes';
import { roleGrantInvitationPorts } from '../auth/role-grants/role-grant-invitation.ports';
import {
  ADMIN,
  asRoot,
  grantStoreFake,
  matches,
  OPERATOR,
  SCHOOL_B,
  seedGrant,
  seedOperator,
  table,
  TENANT_B,
} from '../auth/role-grants/role-grants.spec-helper';
import { acceptIdentityInvitation } from '../identity/identity-invitation-accept.helper';
import { hashInvitationToken } from '../identity/identity-invitation-token.helper';
import type { DomainPersistenceProvisionTenantDto } from './dto/domain-persistence-provision.dto';
import { TenantProvisioningService } from './tenant-provisioning.service';
import { BOOTSTRAP_OWNER_CEILING_REF } from './tenant-provisioning-owner-invitation.helper';
import { provisioningElevationFixture } from './tenant-provisioning-elevation.spec-helper';

/**
 * BP-TENANT-PROVISION-001 (feature 14 FR-013; CTO decision 2026-11-28 under
 * OWNER-INVITE-001, option 2): provisioning creates the tenant aggregate and
 * ONE pending bootstrap-owner invitation through the existing invitation
 * mechanism; the owner's provider subject is bound only at acceptance, through
 * the real acceptance helper and the real role-grant ports. Prisma is the only
 * fake: one in-memory store whose transactions roll every table back.
 */
const ENV = {
  ENCRYPTION_KEY: 'test-only-key',
  BFF_INVITATION_EXPIRY_SECONDS: String(72 * 3600),
  BFF_SETUP_LINK_SECONDS: String(72 * 3600),
  BFF_CEREMONY_ISSUE_LIMIT: '3',
  BFF_CEREMONY_ISSUE_WINDOW_SECONDS: String(3600),
  BFF_CEREMONY_CLAIM_ATTEMPTS: '3',
  BFF_VERIFICATION_LIMIT: '3',
  BFF_VERIFICATION_WINDOW_SECONDS: String(15 * 60),
};
const saved = { ...process.env };
beforeEach(() => Object.assign(process.env, ENV));
afterEach(() => {
  process.env = { ...saved };
});

const OWNER = '3b000000-0000-4000-8000-00000000003b';
const OWNER_EMAIL = 'principal@fixture-school.example';
const INTENT = '00000000-0000-4000-8000-0000000000ab';
const INTENT_2 = '00000000-0000-4000-8000-0000000000ac';
const ACCEPT_INTENT = '66666666-6666-4666-8666-666666666666';
const HOUR = 3600 * 1000;

const dto: DomainPersistenceProvisionTenantDto = {
  owner_contact_email: OWNER_EMAIL,
  country_code: 'KE',
  institution_type: 'secondary',
  institution_name: 'Fixture School',
  legal_ack: true,
  topology: 'STANDALONE',
  intent_id: INTENT,
};

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;
type RawSql = { sql: string; values: unknown[] };

/** The writes of one provisioning, in order; each can be made to fail. */
const WRITES = [
  'tenants.create',
  'organizations.create',
  'schools.create',
  'tenant_provisioning_intents.update',
  'identity_invitations.create',
  'audit_logs.create',
  'audit.logAwait',
  'control_plane_audit_facts.create',
] as const;

function world(opts: { inApp?: boolean } = {}) {
  const db = grantStoreFake();
  seedOperator(db);
  const elevation = provisioningElevationFixture(OPERATOR);
  // The invitee exists at the provider (setup step) but belongs to no tenant.
  db.profiles.rows.push({
    id: OWNER,
    tenant_id: null,
    email: OWNER_EMAIL,
    status: 'active',
  });
  const control = { fail: undefined as string | undefined };
  const failing = <T extends { rows: Row[] }>(name: string, t: T): T => {
    for (const method of ['create', 'update', 'updateMany'] as const) {
      const inner = (t as Record<string, unknown>)[method] as
        ((a: unknown) => Promise<unknown>) | undefined;
      if (!inner) continue;
      (t as Record<string, unknown>)[method] = jest.fn(async (a: unknown) => {
        if (control.fail === `${name}.${method}`) {
          throw new Error(`injected ${name}.${method} failure`);
        }
        return inner(a);
      });
    }
    return t;
  };
  const withUpdates = <T extends { rows: Row[] }>(t: T) =>
    Object.assign(t, {
      update: jest.fn(async (a: { where: Where; data: Row }) => {
        const row = t.rows.find((r) => matches(r, a.where));
        if (!row) throw new Error('not found');
        return Object.assign(row, a.data);
      }),
      updateMany: jest.fn(async (a: { where: Where; data: Row }) => {
        const hits = t.rows.filter((r) => matches(r, a.where));
        hits.forEach((r) => Object.assign(r, a.data));
        return { count: hits.length };
      }),
    });
  Object.assign(db.profiles, {
    updateMany: jest.fn(async (a: { where: Where; data: Row }) => {
      const { OR, ...rest } = a.where as { OR?: Where[] };
      const hits = db.profiles.rows.filter(
        (r) => matches(r, rest) && (!OR || OR.some((alt) => matches(r, alt))),
      );
      hits.forEach((r) => Object.assign(r, a.data));
      return { count: hits.length };
    }),
  });
  const publicUsers = table([], [['id'], ['email']]);
  Object.assign(publicUsers, {
    createMany: jest.fn(async (a: { data: Row }) => {
      await publicUsers.create({ data: a.data });
      return { count: 1 };
    }),
  });
  // FR-075: acceptance writes the owner record, insert-or-nothing.
  const ownerRecords = table([], [['tenant_id']]);
  Object.assign(ownerRecords, {
    createMany: jest.fn(async (a: { data: Row[] }) => {
      for (const data of a.data) await ownerRecords.create({ data });
      return { count: a.data.length };
    }),
  });
  failing('audit_logs', db.audit_logs);
  failing('control_plane_audit_facts', db.control_plane_audit_facts);
  const store: Record<string, unknown> = {
    ...db,
    bff_sessions: elevation.bff_sessions,
    mfa_factor_bindings: elevation.mfa_factor_bindings,
    session_elevations: elevation.session_elevations,
    // The legitimate bootstrap invitee has confirmed this provider address.
    // The published duty-rule reads (FR-017) are the grant store's to answer.
    $queryRaw: jest.fn((sql: RawSql, ...bound: unknown[]) => {
      if (isDutyRuleRead(sql)) return db.$queryRaw(sql, ...bound);
      expect(sql.sql).toMatch(/email_confirmed_at\s+IS\s+NOT\s+NULL/i);
      return Promise.resolve(
        sql.values.includes(OWNER) ? [{ email: OWNER_EMAIL }] : [],
      );
    }),
    tenants: failing('tenants', table([], [['slug']])),
    organizations: failing('organizations', db.organizations),
    schools: failing('schools', table([], [])),
    country_presets: table(
      [{ id: 'KE', currency: 'KES', timezone: 'Africa/Nairobi' }],
      [],
    ),
    tenant_provisioning_intents: failing(
      'tenant_provisioning_intents',
      withUpdates(table([], [['intent_id']])),
    ),
    tenant_lifecycle_transitions: table([], []),
    tenant_restrictions: table([], []),
    entitlement_suspensions: table([], []),
    tenant_cancellations: table([], []),
    tenant_owner_records: ownerRecords,
    public_users: publicUsers,
    identity_invitations: failing(
      'identity_invitations',
      withUpdates(
        table(
          [],
          [['tenant_id', 'issued_by', 'issue_intent_id'], ['token_hash']],
        ),
      ),
    ),
  };
  const tables = () =>
    Object.values(store).filter((t): t is { rows: Row[] } =>
      Array.isArray((t as { rows?: unknown })?.rows),
    );
  const tenants = store.tenants as ReturnType<typeof table>;
  tenants.count.mockImplementation(() => Promise.resolve(tenants.rows.length));
  store.$transaction = jest.fn(async (fn: (tx: unknown) => unknown) => {
    const snapshot = tables().map((t) => t.rows.map((r) => ({ ...r })));
    try {
      return await fn(lockingTx(store));
    } catch (error) {
      tables().forEach((t, i) =>
        t.rows.splice(0, t.rows.length, ...snapshot[i]),
      );
      throw error;
    }
  });
  const audit = {
    logAwait: jest.fn(
      async (
        entry: Row,
        opts: {
          tx: { audit_logs: { create: (a: unknown) => Promise<unknown> } };
        },
      ) => {
        if (control.fail === 'audit.logAwait')
          throw new Error('injected audit');
        await opts.tx.audit_logs.create({
          data: { ...entry },
        });
      },
    ),
  };
  const tokens: string[] = [];
  const delivery = { result: 'sent' as 'sent' | 'failed' };
  const ports = {
    ...roleGrantInvitationPorts(asRoot(db), () => new Date()),
    // Sandbox delivery: the existing port shape, no provider.
    deliver: jest.fn(async (a: { token: string }) => {
      tokens.push(a.token);
      return delivery.result;
    }),
    // INV-SEC-219: the in-app port marks itself; it performs no effect.
    ...(opts.inApp ? { inApp: true as const } : {}),
  };
  const service = new TenantProvisioningService(
    store as never,
    audit as never,
    ports,
  );
  const provision = service.provision.bind(service);
  jest
    .spyOn(service, 'provision')
    .mockImplementation((actor, input) =>
      provision(actor, input, elevation.issue(input)),
    );
  const accept = (
    token: string,
    at = new Date(),
    subjectId = OWNER,
    email = OWNER_EMAIL,
  ) =>
    acceptIdentityInvitation(
      { prisma: store as never, ports, refusalFloorMs: 0 },
      { subjectId, tenantId: null, verifiedEmail: email, now: at },
      { intent_id: ACCEPT_INTENT, token } as never,
    );
  const rows = (name: string) => (store[name] as { rows: Row[] }).rows;
  /** Everything a provisioning may leave behind, apart from the intent row. */
  const leftovers = () => ({
    tenants: rows('tenants').length,
    organizations: rows('organizations').length - 4,
    schools: rows('schools').length,
    invitations: rows('identity_invitations').length,
    audits: rows('audit_logs').length,
  });
  /** A principal of the new tenant: a bound profile or any school grant. */
  const principals = (tenantId: string) => ({
    profiles: db.profiles.rows.filter((p) => p.tenant_id === tenantId).length,
    grants: db.access_grants.rows.filter((g) => g.tenant_id === tenantId)
      .length,
  });
  return {
    db,
    store,
    rows,
    service,
    accept,
    tokens,
    delivery,
    control,
    leftovers,
    principals,
    elevation,
    rawProvision: provision,
  };
}

const NOTHING = {
  tenants: 0,
  organizations: 0,
  schools: 0,
  invitations: 0,
  audits: 0,
};

describe('BP-TENANT-PROVISION-001 provisioning with a pending bootstrap-owner invitation', () => {
  it('hosted first school: an empty tenant store gets an ADR-006 standalone root/leaf pair and an accepted school administrator, not a group root', async () => {
    const w = world();
    w.db.organizations.rows.length = 0;
    expect(w.rows('tenants')).toHaveLength(0);
    expect(w.rows('schools')).toHaveLength(0);
    const result = await w.service.provision(OPERATOR, dto);
    const [leaf] = w.rows('organizations');
    const [school] = w.rows('schools');
    expect(w.rows('organizations')).toHaveLength(1);
    expect(w.rows('schools')).toHaveLength(1);
    expect(leaf).toMatchObject({
      tenant_id: result.tenant_id,
      type: 'school',
      parent_organization_id: null,
    });
    expect(school).toMatchObject({
      tenant_id: result.tenant_id,
      organization_id: leaf.id,
    });
    expect(result.organization_ids).toEqual([leaf.id]);
    expect(w.principals(result.tenant_id!)).toEqual({ profiles: 0, grants: 0 });
    const accepted = await w.accept(w.tokens[0]);
    expect(
      w.db.access_grants.rows.find((g) => g.id === accepted.grant_id),
    ).toMatchObject({
      principal_id: OWNER,
      tenant_id: result.tenant_id,
      organization_id: leaf.id,
      role: 'school_administrator',
    });
    await expect(
      w.service.provision(OPERATOR, { ...dto, topology: 'GROUP' }),
    ).rejects.toMatchObject({
      code: ErrorCode.TENANT_PROVISION_PROFILE_INVALID,
    });
    expect(w.rows('tenants')).toHaveLength(1);
  });

  it('BP-TENANT-PROVISION-001 BP-BLUEPRINT-0084-R01-AC-001: one transition creates the aggregate, ONE pending owner invitation and the audit facts, with no principal and no secret in the answer', async () => {
    const w = world();
    const result = await w.service.provision(OPERATOR, dto);
    const tenantId = w.rows('tenants')[0].id as string;
    const leaf = w.rows('organizations')[4].id as string;
    expect(result).toEqual({
      tenant_id: tenantId,
      organization_ids: [leaf],
      state: 'COMMITTED',
      recovery_hint: null,
      owner_state: 'INVITED_NOT_ACCEPTED',
      owner_invitation_expires_at: expect.any(String),
    });
    expect(w.leftovers()).toEqual({
      tenants: 1,
      organizations: 1,
      schools: 1,
      invitations: 1,
      audits: 2,
    });
    const [invitation] = w.rows('identity_invitations');
    expect(invitation).toMatchObject({
      tenant_id: tenantId,
      organization_id: leaf,
      issued_by: OPERATOR,
      issue_intent_id: INTENT,
      capability_ceiling_ref: BOOTSTRAP_OWNER_CEILING_REF,
      state: 'pending',
      purpose: 'staff',
    });
    // Single-use secret held server-side as a hash only; 72 h from config.
    expect(invitation.token_hash).toBe(hashInvitationToken(w.tokens[0]));
    const ttl = (invitation.expires_at as Date).getTime() - Date.now();
    expect(ttl).toBeGreaterThan(71 * HOUR);
    expect(ttl).toBeLessThanOrEqual(72 * HOUR);
    expect(JSON.stringify(result)).not.toContain(w.tokens[0]);
    expect(JSON.stringify(result)).not.toContain(invitation.id as string);
    expect(
      w
        .rows('audit_logs')
        .map((r) => r.action)
        .sort(),
    ).toEqual(['CREATE', 'identity.invitation.issued']);
    // Until acceptance the tenant has no principal and no grant.
    expect(w.principals(tenantId)).toEqual({ profiles: 0, grants: 0 });
    expect(w.rows('tenants')[0]).toMatchObject({
      status: 'pending',
      subscription_tier: null,
    });
  });

  it.each(WRITES)(
    'BP-TENANT-PROVISION-001 BP-BLUEPRINT-0084-R01-AC-001: a failure injected at %s leaves nothing behind, and the retry returns one coherent bootstrap',
    async (step) => {
      const w = world();
      w.control.fail = step;
      await expect(w.service.provision(OPERATOR, dto)).rejects.toThrow(
        'injected',
      );
      expect(w.leftovers()).toEqual(NOTHING);
      expect(w.tokens).toHaveLength(0);
      expect(w.elevation.session_elevations.rows[0].consumed_at).toBeNull();
      const [failed, ...more] = w.rows('tenant_provisioning_intents');
      expect(more).toHaveLength(0);
      expect(failed.state).toBe('FAILED');
      expect(failed.tenant_id ?? null).toBeNull();
      w.control.fail = undefined;
      const done = await w.service.provision(OPERATOR, dto);
      expect(done).toMatchObject({
        state: 'COMMITTED',
        owner_state: 'INVITED_NOT_ACCEPTED',
      });
      expect(w.leftovers()).toEqual({
        tenants: 1,
        organizations: 1,
        schools: 1,
        invitations: 1,
        audits: 2,
      });
      expect(w.tokens).toHaveLength(1);
    },
  );

  it('P2 real provisioning commits the elevation with the aggregate and refuses its replay', async () => {
    const w = world();
    const use = w.elevation.issue(dto);
    const first = await w.rawProvision(OPERATOR, dto, use);
    expect(first.state).toBe('COMMITTED');
    expect(w.elevation.session_elevations.rows[0]).toMatchObject({
      consumed_at: expect.any(Date),
      revoked_at: expect.any(Date),
    });
    await expect(w.rawProvision(OPERATOR, dto, use)).rejects.toMatchObject({
      code: ErrorCode.AUTH_ELEVATION_REQUIRED,
    });
    expect(w.rows('tenants')).toHaveLength(1);
    expect(w.rows('identity_invitations')).toHaveLength(1);
  });

  it('BP-TENANT-PROVISION-001 BP-BLUEPRINT-0040-R01-AC-001: a replay returns the first result and issues no second invitation; a changed body or owner under the same intent is refused', async () => {
    const w = world();
    const first = await w.service.provision(OPERATOR, dto);
    const replay = await w.service.provision(OPERATOR, dto);
    expect(replay).toEqual(first);
    expect(w.rows('identity_invitations')).toHaveLength(1);
    expect(w.tokens).toHaveLength(1);
    await expect(
      w.service.provision(OPERATOR, { ...dto, institution_name: 'Other' }),
    ).rejects.toMatchObject({
      response: { code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST' },
    });
    await expect(
      w.service.provision(OPERATOR, {
        ...dto,
        owner_contact_email: 'someone.else@fixture-school.example',
      }),
    ).rejects.toMatchObject({
      code: ErrorCode.TENANT_PROVISION_SUBJECT_CONFLICT,
    });
    expect(w.leftovers()).toMatchObject({ tenants: 1, invitations: 1 });
    expect(w.tokens).toHaveLength(1);
  });

  it('B1 committed recovery spends its fresh proof once with zero additional effects', async () => {
    const w = world();
    const first = await w.rawProvision(OPERATOR, dto, w.elevation.issue(dto));
    const before = w.leftovers();
    const use = w.elevation.issue(dto);
    const recovered = await w.rawProvision(OPERATOR, dto, use);
    expect(recovered).toEqual(first);
    expect(w.leftovers()).toEqual(before);
    expect(w.tokens).toHaveLength(1);
    expect(w.elevation.session_elevations.rows[0]).toMatchObject({
      consumed_at: expect.any(Date),
      revoked_at: expect.any(Date),
    });
    await expect(w.rawProvision(OPERATOR, dto, use)).rejects.toMatchObject({
      code: ErrorCode.AUTH_ELEVATION_REQUIRED,
    });
    expect(w.leftovers()).toEqual(before);
  });

  it('BP-TENANT-PROVISION-001 BP-BLUEPRINT-0467-R01-AC-001: a principal without a live platform-operator grant is refused before any read or write', async () => {
    const w = world();
    const stranger = '3c000000-0000-4000-8000-00000000003c';
    w.db.profiles.rows.push({
      id: stranger,
      tenant_id: null,
      status: 'active',
    });
    await expect(w.service.provision(stranger, dto)).rejects.toMatchObject({
      code: ErrorCode.ACCESS_AUTHORITY_DENIED,
    });
    expect(w.leftovers()).toEqual(NOTHING);
    expect(w.rows('tenant_provisioning_intents')).toHaveLength(0);
    expect(w.tokens).toHaveLength(0);
  });

  it("BP-TENANT-PROVISION-001 BP-BLUEPRINT-0040-R02-AC-001: another tenant's school administrator is refused and nothing is created", async () => {
    const w = world();
    seedGrant(w.db, {
      tenant_id: TENANT_B,
      organization_id: SCHOOL_B,
      principal_id: ADMIN,
    });
    await expect(w.service.provision(ADMIN, dto)).rejects.toMatchObject({
      code: ErrorCode.ACCESS_AUTHORITY_DENIED,
    });
    expect(w.leftovers()).toEqual(NOTHING);
    expect(w.rows('tenant_provisioning_intents')).toHaveLength(0);
  });

  it('BP-TENANT-PROVISION-001 BP-INVITATION-ACCEPT-001: acceptance binds the verified subject, and only then does a principal with the bootstrap grant exist', async () => {
    const w = world();
    const result = await w.service.provision(OPERATOR, dto);
    const tenantId = result.tenant_id as string;
    expect(w.principals(tenantId)).toEqual({ profiles: 0, grants: 0 });

    const accepted = await w.accept(w.tokens[0]);
    expect(w.principals(tenantId)).toEqual({ profiles: 1, grants: 1 });
    expect(w.db.profiles.rows.find((p) => p.id === OWNER)).toMatchObject({
      tenant_id: tenantId,
    });
    expect(
      w.db.access_grants.rows.find((g) => g.id === accepted.grant_id),
    ).toMatchObject({
      principal_id: OWNER,
      role: 'school_administrator',
      tenant_id: tenantId,
      organization_id: result.organization_ids[0],
      granted_by: OPERATOR,
    });
    expect(w.rows('identity_invitations')[0]).toMatchObject({
      state: 'consumed',
      consumed_by_subject: OWNER,
    });
    await expect(
      w.service.status({ catalogueClasses: ['PROVISIONING'] }, INTENT),
    ).resolves.toMatchObject({ owner_state: 'ACCEPTED' });
  });

  it('BP-TENANT-PROVISION-001 BP-INVITATION-ACCEPT-001 (feature 82 FR-019): a published duty rule still refuses the bootstrap owner grant and binds nothing', async () => {
    const w = world();
    const result = await w.service.provision(OPERATOR, dto);
    w.db.dutyRules.platform = [pairWithin('school_administrator')];
    // A refused grant rule rolls the acceptance back with this answer.
    await expect(w.accept(w.tokens[0])).rejects.toMatchObject({
      response: { code: ErrorCode.RELEASE_OPERATION_DISABLED },
    });
    expect(w.principals(result.tenant_id as string)).toEqual({
      profiles: 0,
      grants: 0,
    });
    expect(w.rows('identity_invitations')[0].state).toBe('pending');
  });

  it('BP-TENANT-PROVISION-001 BP-INVITATION-ACCEPT-001: an expired or a reused owner invitation binds nothing', async () => {
    const w = world();
    const result = await w.service.provision(OPERATOR, dto);
    const tenantId = result.tenant_id as string;
    const late = new Date(Date.now() + 73 * HOUR);
    await expect(w.accept(w.tokens[0], late)).rejects.toBeDefined();
    expect(w.principals(tenantId)).toEqual({ profiles: 0, grants: 0 });
    expect(w.rows('identity_invitations')[0].state).toBe('pending');

    await w.accept(w.tokens[0]);
    const other = '3d000000-0000-4000-8000-00000000003d';
    w.db.profiles.rows.push({
      id: other,
      tenant_id: null,
      email: OWNER_EMAIL,
      status: 'active',
    });
    await expect(
      w.accept(w.tokens[0], new Date(), other),
    ).rejects.toBeDefined();
    expect(w.principals(tenantId)).toEqual({ profiles: 1, grants: 1 });
    expect(
      w.db.profiles.rows.find((p) => p.id === other)?.tenant_id,
    ).toBeNull();
  });

  it('BP-TENANT-PROVISION-001 FR-020: a failed delivery withdraws the owner invitation and the operator view says it is unusable', async () => {
    const w = world();
    w.delivery.result = 'failed';
    const result = await w.service.provision(OPERATOR, dto);
    expect(result).toMatchObject({
      state: 'COMMITTED',
      owner_state: 'INVITATION_UNUSABLE',
    });
    expect(result.recovery_hint).toMatch(/revoke it and issue/);
    expect(w.rows('identity_invitations')[0].state).toBe('withdrawn');
    await expect(w.accept(w.tokens[0])).rejects.toBeDefined();
    expect(w.principals(result.tenant_id as string)).toEqual({
      profiles: 0,
      grants: 0,
    });
  });

  it('INV-SEC-219 BP-TENANT-PROVISION-001: an in-app delivery port cannot show the owner link here, so the invitation is withdrawn, never reported as sent', async () => {
    const w = world({ inApp: true });
    const result = await w.service.provision(OPERATOR, dto);
    expect(result).toMatchObject({
      state: 'COMMITTED',
      owner_state: 'INVITATION_UNUSABLE',
    });
    expect(w.rows('identity_invitations')[0].state).toBe('withdrawn');
    expect(w.tokens).toEqual([]);
    await expect(w.accept('any-token')).rejects.toBeDefined();
  });

  it('BP-TENANT-PROVISION-001 BP-BLUEPRINT-0085-R01-AC-001: a second intent for the same owner contact creates no second tenant or invitation', async () => {
    const w = world();
    await w.service.provision(OPERATOR, dto);
    // The live-subject partial unique index refuses the second live intent.
    const intents = w.store.tenant_provisioning_intents as {
      create: jest.Mock;
      rows: Row[];
    };
    const create = intents.create.getMockImplementation()!;
    intents.create.mockImplementation(async (a: { data: Row }) => {
      if (
        intents.rows.some(
          (r) => r.provider_subject_hash === a.data.provider_subject_hash,
        )
      ) {
        throw new Prisma.PrismaClientKnownRequestError('dup', {
          code: 'P2002',
          clientVersion: 'x',
        });
      }
      return create(a);
    });
    await expect(
      w.service.provision(OPERATOR, { ...dto, intent_id: INTENT_2 }),
    ).rejects.toMatchObject({
      code: ErrorCode.TENANT_PROVISION_SUBJECT_CONFLICT,
    });
    expect(w.leftovers()).toMatchObject({ tenants: 1, invitations: 1 });
  });
});
