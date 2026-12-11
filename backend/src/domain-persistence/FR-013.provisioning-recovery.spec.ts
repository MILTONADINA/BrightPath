/**
 * FR-013 / BP-TENANT-PROVISION-001 (US-14.4) provisioning recovery rows:
 *  (1) BP-BLUEPRINT-0038-R01-AC-001 group-root / cross-tenant / duplicate
 *      pair rejection and direct-leaf listing (shape only; GROUP stays off)
 *  (2) BP-BLUEPRINT-0103-R01-AC-001 pending/recoverable state after an
 *      interruption between provider identity and commit
 *  (3) BP-BLUEPRINT-0105-R01-AC-001 invalid profile -> 422 before any write,
 *      retry with valid input resolves the same intent
 *  (4) BP-BLUEPRINT-0467-R01-AC-001 caller-selected privilege is refused
 *  (5) BP-BLUEPRINT-0085-R01-AC-001 duplicate bootstrap race and custom domain
 *  (6) BP-BLUEPRINT-0040-R01/R02-AC-001 cross-tenant support through an
 *      ordinary tenant method is denied
 *  plus BP-BLUEPRINT-0084-R01-AC-001: an injected failure at every aggregate
 *  write leaves no orphan and a retry returns one coherent bootstrap.
 *
 * CTO decision 2026-11-28 (OWNER-INVITE-001): the aggregate carries ONE
 * pending bootstrap-owner invitation instead of a principal and grant; the
 * subject is bound only at acceptance. Operator authority and acceptance are
 * proven against the real grant store in
 * tenant-provisioning.bp-tenant-provision-001.spec.ts; this file stubs the
 * authority check to focus on recovery.
 */
jest.mock('./tenant-provisioning-operator.helper', () => ({
  assertProvisioningOperator: jest.fn().mockResolvedValue(undefined),
}));
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { SUPPORTED_PROVISIONING_TOPOLOGIES } from '../common/graph-domain-persistence-policy-helper';
import {
  assertNotCrossTenantSupport,
  domainPersistenceMutationActor,
  domainPersistenceOperator,
} from './domain-persistence-identity.helper';
import {
  PROVISION_RECOVERY_HINTS,
  type DomainPersistenceProvisionTenantDto,
} from './dto/domain-persistence-provision.dto';
import { TenantConfigController } from './tenant-config.controller';
import {
  listDirectSchoolLeaves,
  listRootSchoolPairs,
  validateTenantTopology,
  type TopologyOrganization,
} from './tenant-group-topology.helper';
import { TenantPlatformLifecycleController } from './tenant-platform-lifecycle.controller';
import { TenantProvisioningService } from './tenant-provisioning.service';
import { INTENT_LEASE_MS } from './tenant-provisioning-intent.helper';
import { provisioningElevationFixture } from './tenant-provisioning-elevation.spec-helper';

const OPERATOR = '00000000-0000-4000-8000-0000000000a9';
const OWNER_EMAIL = 'principal@fixture-school.example';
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
const savedEnv = { ...process.env };
beforeEach(() => Object.assign(process.env, ENV));
afterEach(() => {
  process.env = { ...savedEnv };
});
const INTENT = '00000000-0000-4000-8000-0000000000ab';
const INTENT_2 = '00000000-0000-4000-8000-0000000000ac';
const T1 = '00000000-0000-4000-8000-0000000000c1';
const T2 = '00000000-0000-4000-8000-0000000000c2';
const PROVISIONING_OPERATOR = { catalogueClasses: ['PROVISIONING'] as const };

const dto: DomainPersistenceProvisionTenantDto = {
  owner_contact_email: OWNER_EMAIL,
  country_code: 'KE',
  institution_type: 'secondary',
  institution_name: 'Fixture School',
  legal_ack: true,
  topology: 'STANDALONE',
  intent_id: INTENT,
};

async function codeOf(
  p: Promise<unknown> | (() => unknown),
): Promise<string | undefined> {
  try {
    await (typeof p === 'function' ? p() : p);
    return undefined;
  } catch (error) {
    return error instanceof DomainException
      ? error.code
      : `OTHER:${(error as Error).message}`;
  }
}

type Store = Record<
  | 'intents'
  | 'tenants'
  | 'organizations'
  | 'schools'
  | 'profiles'
  | 'grants'
  | 'invitations'
  | 'audits',
  any[]
>;

/**
 * In-memory provisioning database: transactions are serialized (as the
 * unique indexes and row locks serialize them) and roll every store back on
 * failure. `fail` names one write to break; `failRecord` breaks the
 * FAILED-state bookkeeping too, which models a crash after provider identity.
 */
function harness() {
  const elevation = provisioningElevationFixture(OPERATOR);
  const db: Store = {
    intents: [],
    tenants: [],
    organizations: [],
    schools: [],
    profiles: [],
    grants: [],
    invitations: [],
    audits: [],
  };
  const control = { fail: undefined as string | undefined, failRecord: false };
  const hit = (name: string) => {
    if (control.fail === name) throw new Error(`injected ${name} failure`);
  };
  const intentsApi = {
    findUnique: jest.fn(async ({ where }) => {
      const row = db.intents.find((i) => i.intent_id === where.intent_id);
      return row ? { ...row } : null;
    }),
    create: jest.fn(async ({ data }) => {
      // intent_id unique, and the partial unique index on a live subject.
      if (
        db.intents.some(
          (i) =>
            i.intent_id === data.intent_id ||
            (i.provider_subject_hash === data.provider_subject_hash &&
              i.state !== 'ABANDONED'),
        )
      ) {
        throw new Prisma.PrismaClientKnownRequestError('dup', {
          code: 'P2002',
          clientVersion: 'x',
        });
      }
      const row = {
        id: `row-${db.intents.length + 1}`,
        tenant_id: null,
        organization_ids: [],
        ...data,
      };
      db.intents.push(row);
      return row;
    }),
    update: jest.fn(async ({ where, data }) => {
      hit('intent-commit');
      return Object.assign(
        db.intents.find((i) => i.id === where.id)!,
        data,
      );
    }),
    updateMany: jest.fn(async ({ where, data }) => {
      if (control.failRecord) throw new Error('database unavailable');
      const row = db.intents.find(
        (i) => i.id === where.id && where.state.in.includes(i.state),
      );
      if (row) Object.assign(row, data);
      return { count: row ? 1 : 0 };
    }),
  };
  const invitationsApi = {
    create: jest.fn(async ({ data }) => {
      hit('invitation');
      const row = { id: `inv-${db.invitations.length + 1}`, ...data };
      db.invitations.push(row);
      return row;
    }),
    count: jest.fn(async () => db.invitations.length),
    findFirst: jest.fn(
      async ({ where }) =>
        db.invitations.find(
          (i) =>
            i.tenant_id === where.tenant_id &&
            i.issue_intent_id === where.issue_intent_id,
        ) ?? null,
    ),
  };
  const tx = {
    bff_sessions: elevation.bff_sessions,
    mfa_factor_bindings: elevation.mfa_factor_bindings,
    session_elevations: elevation.session_elevations,
    $executeRaw: jest.fn(() => Promise.resolve(1)),
    control_plane_audit_facts: {
      create: jest.fn(() => Promise.resolve({ id: 'audit' })),
    },
    identity_invitations: invitationsApi,
    audit_logs: {
      create: jest.fn(
        async ({ data }) => (hit('invitation-audit'), db.audits.push(data)),
      ),
    },
    tenants: {
      count: jest.fn(() => Promise.resolve(db.tenants.length)),
      create: jest.fn(async ({ data }) => {
        hit('tenant');
        if (db.tenants.some((t) => t.slug === data.slug)) {
          throw new Prisma.PrismaClientKnownRequestError('dup slug', {
            code: 'P2002',
            clientVersion: 'x',
          });
        }
        const row = { id: `tenant-${db.tenants.length + 1}`, ...data };
        db.tenants.push(row);
        return { id: row.id };
      }),
    },
    organizations: {
      create: jest.fn(async ({ data }) => {
        hit('organization');
        const row = { id: `org-${db.organizations.length + 1}`, ...data };
        db.organizations.push(row);
        return { id: row.id };
      }),
    },
    schools: {
      create: jest.fn(
        async ({ data }) => (hit('school'), db.schools.push(data), data),
      ),
    },
    tenant_provisioning_intents: intentsApi,
  };
  let queue: Promise<unknown> = Promise.resolve();
  const prisma = {
    bff_sessions: elevation.bff_sessions,
    mfa_factor_bindings: elevation.mfa_factor_bindings,
    session_elevations: elevation.session_elevations,
    country_presets: {
      findUnique: jest.fn(async ({ where }) =>
        where.id === 'KE'
          ? { id: 'KE', currency: 'KES', timezone: 'Africa/Nairobi' }
          : null,
      ),
    },
    tenant_provisioning_intents: intentsApi,
    identity_invitations: invitationsApi,
    tenant_lifecycle_transitions: {
      findFirst: jest.fn().mockResolvedValue(null),
    },
    $transaction: jest.fn((fn: (t: typeof tx) => Promise<unknown>) => {
      const run = queue.then(async () => {
        const snapshot = structuredClone(db);
        const elevationSnapshot = structuredClone(
          elevation.session_elevations.rows,
        );
        try {
          return await fn(tx);
        } catch (error) {
          Object.assign(db, snapshot);
          elevation.session_elevations.rows.splice(
            0,
            elevation.session_elevations.rows.length,
            ...elevationSnapshot,
          );
          throw error;
        }
      });
      queue = run.catch(() => undefined);
      return run;
    }),
  };
  const audit = {
    logAwait: jest.fn(async () => hit('audit')),
  };
  const ports = {
    withinInviterCeiling: jest.fn().mockResolvedValue(true),
    separationOfDutyClear: jest.fn().mockResolvedValue(true),
    deliver: jest.fn().mockResolvedValue('sent'),
    grantOnAcceptance: jest.fn().mockResolvedValue(null),
  };
  const service = new TenantProvisioningService(
    prisma as never,
    audit as never,
    ports,
  );
  const provision = service.provision.bind(service);
  jest
    .spyOn(service, 'provision')
    .mockImplementation((actor, input) =>
      provision(actor, input, elevation.issue(input)),
    );
  return { service, db, control, tx, ports, prisma };
}

function org(
  id: string,
  kind: 'GROUP' | 'SCHOOL',
  parent: string | null,
  tenant = T1,
): TopologyOrganization {
  return { id, tenant_id: tenant, kind, parent_organization_id: parent };
}

describe('FR-013 provisioning recovery (BP-TENANT-PROVISION-001)', () => {
  describe('(1) BP-BLUEPRINT-0038-R01-AC-001 topology shape', () => {
    const group = [
      org('root', 'GROUP', null),
      org('a', 'SCHOOL', 'root'),
      org('b', 'SCHOOL', 'root'),
    ];
    const pairs = [
      { school_id: 's-a', tenant_id: T1, organization_id: 'a' },
      { school_id: 's-b', tenant_id: T1, organization_id: 'b' },
    ];

    it('accepts a standalone root that is its own single leaf', () => {
      expect(
        validateTenantTopology({
          tenantId: T1,
          topology: 'STANDALONE',
          rootId: 'root',
          organizations: [org('root', 'SCHOOL', null)],
          pairs: [{ school_id: 's', tenant_id: T1, organization_id: 'root' }],
        }),
      ).toEqual({ ok: true, leafIds: ['root'] });
    });

    it('accepts a group whose direct school leaves are each paired once', () => {
      expect(
        validateTenantTopology({
          tenantId: T1,
          topology: 'GROUP',
          rootId: 'root',
          organizations: group,
          pairs,
        }),
      ).toEqual({
        ok: true,
        leafIds: ['a', 'b'],
      });
    });

    it.each([
      [
        'group root used as a leaf',
        [
          ...pairs,
          { school_id: 's-r', tenant_id: T1, organization_id: 'root' },
        ],
        group,
        'GROUP_ROOT_AS_LEAF',
      ],
      [
        'cross-tenant pair',
        [pairs[0], { school_id: 's-b', tenant_id: T2, organization_id: 'b' }],
        group,
        'CROSS_TENANT_PAIR',
      ],
      [
        'cross-tenant leaf organization',
        pairs,
        [...group.slice(0, 2), org('b', 'SCHOOL', 'root', T2)],
        'CROSS_TENANT_ORGANIZATION',
      ],
      [
        'duplicate leaf pair',
        [...pairs, { school_id: 's-x', tenant_id: T1, organization_id: 'a' }],
        group,
        'DUPLICATE_LEAF_PAIR',
      ],
      [
        'duplicate school pair',
        [pairs[0], { school_id: 's-a', tenant_id: T1, organization_id: 'b' }],
        group,
        'DUPLICATE_SCHOOL_PAIR',
      ],
      ['unpaired leaf', [pairs[0]], group, 'UNPAIRED_LEAF'],
      [
        'grandchild leaf',
        pairs,
        [...group, org('c', 'SCHOOL', 'a')],
        'LEAF_NOT_DIRECT_CHILD',
      ],
      [
        'nested group',
        pairs,
        [...group, org('g2', 'GROUP', 'root')],
        'NESTED_GROUP',
      ],
    ])('rejects %s', (_label, pairSet, orgs, reason) => {
      expect(
        validateTenantTopology({
          tenantId: T1,
          topology: 'GROUP',
          rootId: 'root',
          organizations: orgs,
          pairs: pairSet,
        }),
      ).toEqual({ ok: false, reason });
    });

    it("listing traverses only the root's direct school leaves", () => {
      const orgs = [
        ...group,
        org('grand', 'SCHOOL', 'a'),
        org('other-root', 'GROUP', null),
        org('other-leaf', 'SCHOOL', 'other-root'),
        org('foreign', 'SCHOOL', 'root', T2),
      ];
      expect(listDirectSchoolLeaves('root', orgs)).toEqual(['a', 'b']);
      expect(
        listDirectSchoolLeaves('solo', [org('solo', 'SCHOOL', null)]),
      ).toEqual(['solo']);
      const allPairs = [
        ...pairs,
        { school_id: 's-o', tenant_id: T1, organization_id: 'other-leaf' },
      ];
      expect(
        listRootSchoolPairs('root', orgs, allPairs).map((p) => p.school_id),
      ).toEqual(['s-a', 's-b']);
    });

    it('GROUP stays disabled: the service refuses it before any write', async () => {
      expect(SUPPORTED_PROVISIONING_TOPOLOGIES).toEqual(['STANDALONE']);
      const h = harness();
      expect(
        await codeOf(
          h.service.provision(OPERATOR, { ...dto, topology: 'GROUP' }),
        ),
      ).toBe(ErrorCode.TENANT_PROVISION_PROFILE_INVALID);
      expect(h.db.intents).toHaveLength(0);
      expect(h.tx.tenants.create).not.toHaveBeenCalled();
    });
  });

  describe('(2) BP-BLUEPRINT-0103-R01-AC-001 interruption after provider identity', () => {
    it('exposes PENDING with a recovery hint and a retry resumes the same intent without an orphan invitation', async () => {
      const h = harness();
      h.control.fail = 'invitation';
      h.control.failRecord = true; // the process dies before it can record FAILED
      await expect(h.service.provision(OPERATOR, dto)).rejects.toThrow();
      expect(h.db.invitations).toHaveLength(0);
      expect(h.db.tenants).toHaveLength(0);

      const pending = await h.service.status(PROVISIONING_OPERATOR, INTENT);
      expect(pending).toEqual({
        tenant_id: null,
        organization_ids: [],
        state: 'PENDING',
        recovery_hint: PROVISION_RECOVERY_HINTS.PENDING,
        owner_state: null,
        owner_invitation_expires_at: null,
      });

      h.control.fail = undefined;
      h.control.failRecord = false;
      const done = await h.service.provision(OPERATOR, dto);
      expect(done.state).toBe('COMMITTED');
      expect(h.db.intents).toHaveLength(1);
      expect(h.db.tenants).toHaveLength(1);
      expect(h.db.invitations).toHaveLength(1);
      expect(h.db.grants).toHaveLength(0);
    });

    it('reports FAILED with its hint, then the retry resumes the same intent', async () => {
      const h = harness();
      h.control.fail = 'school';
      await expect(h.service.provision(OPERATOR, dto)).rejects.toThrow(
        'school',
      );
      expect(
        await h.service.status(PROVISIONING_OPERATOR, INTENT),
      ).toMatchObject({
        state: 'FAILED',
        recovery_hint: PROVISION_RECOVERY_HINTS.FAILED,
      });
      h.control.fail = undefined;
      expect((await h.service.provision(OPERATOR, dto)).state).toBe(
        'COMMITTED',
      );
      expect(h.db.intents).toHaveLength(1);
    });

    it('reports ABANDONED once the lease expired, and never resumes it', async () => {
      const h = harness();
      h.control.fail = 'tenant';
      await expect(h.service.provision(OPERATOR, dto)).rejects.toThrow();
      h.db.intents[0].expires_at = new Date(Date.now() - INTENT_LEASE_MS);
      expect(
        await h.service.status(PROVISIONING_OPERATOR, INTENT),
      ).toMatchObject({
        state: 'ABANDONED',
        recovery_hint: PROVISION_RECOVERY_HINTS.ABANDONED,
      });
      h.control.fail = undefined;
      expect((await h.service.provision(OPERATOR, dto)).state).toBe(
        'ABANDONED',
      );
      expect(h.db.tenants).toHaveLength(0);
    });
  });

  describe('(3) BP-BLUEPRINT-0105-R01-AC-001 invalid profile', () => {
    const { country_code: _c, ...noCountry } = dto;
    const { institution_type: _i, ...noType } = dto;
    it.each([
      ['legal_ack false', { ...dto, legal_ack: false }],
      ['missing country', noCountry],
      ['malformed country', { ...dto, country_code: 'kenya' }],
      ['missing institution type', noType],
      ['blank institution name', { ...dto, institution_name: '  ' }],
      ['invalid organization shape', { ...dto, topology: 'FEDERATION' }],
      ['unknown country (no guessed profile)', { ...dto, country_code: 'ZZ' }],
    ])(
      '%s -> 422 before any write; a valid retry resolves the same intent',
      async (_label, bad) => {
        const h = harness();
        expect(await codeOf(h.service.provision(OPERATOR, bad as never))).toBe(
          ErrorCode.TENANT_PROVISION_PROFILE_INVALID,
        );
        expect(h.db.intents).toHaveLength(0);
        expect(h.tx.tenants.create).not.toHaveBeenCalled();
        const done = await h.service.provision(OPERATOR, dto);
        expect(done.state).toBe('COMMITTED');
        expect(h.db.intents).toEqual([
          expect.objectContaining({ intent_id: INTENT, state: 'COMMITTED' }),
        ]);
        // Nothing guessed: no trial, tier or curriculum.
        expect(h.db.tenants[0]).toMatchObject({
          status: 'pending',
          subscription_tier: null,
        });
        expect(h.db.tenants[0]).not.toHaveProperty('curriculum');
      },
    );

    it('the HTTP status of the code is 422', () => {
      const error = new DomainException(
        ErrorCode.TENANT_PROVISION_PROFILE_INVALID,
        'x',
      );
      expect(error.getStatus()).toBe(422);
    });
  });

  describe('(4) BP-BLUEPRINT-0467-R01-AC-001 privilege injection', () => {
    it.each([
      'role',
      'roles',
      'owner_user_id',
      'owner',
      'subject',
      'user_id',
      'tenant_id',
      'principal_id',
      'grant',
    ])(
      'a caller-supplied %s is refused before any read or write',
      async (key) => {
        const h = harness();
        const code = await codeOf(
          h.service.provision(OPERATOR, { ...dto, [key]: 'x' } as never),
        );
        expect(code).toBe(ErrorCode.TENANT_PROVISION_PRIVILEGE_REJECTED);
        expect(h.ports.withinInviterCeiling).not.toHaveBeenCalled();
        expect(h.db.intents).toHaveLength(0);
      },
    );

    it('provisioning writes no principal and no grant: only one pending owner invitation for the named contact', async () => {
      const h = harness();
      await h.service.provision(OPERATOR, dto);
      expect(h.db.grants).toEqual([]);
      expect(h.db.profiles).toEqual([]);
      expect(h.db.invitations).toEqual([
        expect.objectContaining({
          tenant_id: 'tenant-1',
          organization_id: 'org-1',
          issued_by: OPERATOR,
          capability_ceiling_ref: 'ceiling:school_administrator',
          state: 'pending',
        }),
      ]);
      expect(JSON.stringify(h.db.invitations)).not.toContain(OWNER_EMAIL);
    });
  });

  describe('(5) BP-BLUEPRINT-0085-R01-AC-001 duplicate bootstrap and custom domain', () => {
    it('a concurrent duplicate of the same intent creates no second tenant or owner invitation', async () => {
      const h = harness();
      const outcomes = await Promise.allSettled([
        h.service.provision(OPERATOR, dto),
        h.service.provision(OPERATOR, dto),
      ]);
      // Amendment 4 point 7: a duplicate shares the intent, not another spend.
      const committed = outcomes.filter(
        (result) => result.status === 'fulfilled',
      );
      const refused = outcomes.filter((result) => result.status === 'rejected');
      expect(committed).toEqual([
        {
          status: 'fulfilled',
          value: expect.objectContaining({ state: 'COMMITTED' }),
        },
      ]);
      expect(refused).toEqual([
        {
          status: 'rejected',
          reason: expect.objectContaining({
            code: ErrorCode.AUTH_ELEVATION_REQUIRED,
          }),
        },
      ]);
      expect(h.db.tenants).toHaveLength(1);
      expect(h.db.invitations).toHaveLength(1);
    });

    it('a second intent for the same owner contact creates no second tenant or owner invitation', async () => {
      const h = harness();
      await h.service.provision(OPERATOR, dto);
      expect(
        await codeOf(
          h.service.provision(OPERATOR, { ...dto, intent_id: INTENT_2 }),
        ),
      ).toBe(ErrorCode.TENANT_PROVISION_SUBJECT_CONFLICT);
      expect(h.db.tenants).toHaveLength(1);
      expect(h.db.invitations).toHaveLength(1);
    });

    it('a custom-domain reservation cannot select or authenticate a tenant in provisioning', async () => {
      const h = harness();
      expect(
        await codeOf(
          h.service.provision(OPERATOR, {
            ...dto,
            custom_domain: 'school.example',
          } as never),
        ),
      ).toBe(ErrorCode.TENANT_PROVISION_PROFILE_INVALID);
      expect(
        await codeOf(
          h.service.provision(OPERATOR, {
            ...dto,
            tenant_domain: 'school.example',
          } as never),
        ),
      ).toBe(ErrorCode.TENANT_PROVISION_PRIVILEGE_REJECTED);
      await h.service.provision(OPERATOR, dto);
      expect(h.tx.tenants.create.mock.calls[0][0].data).not.toHaveProperty(
        'domain',
      );
      // No owner or subject is ever resolved through a tenant/domain lookup.
      expect(h.prisma).not.toHaveProperty('tenants');
    });
  });

  describe('(6) BP-BLUEPRINT-0040-R01/R02-AC-001 cross-tenant support', () => {
    const support = {
      user: { sub: OPERATOR, tenant_id: T1, actorSub: 'support-actor' },
    };
    const impersonated = {
      user: { sub: OPERATOR, tenant_id: T1, impersonationSessionId: 'imp-1' },
    };

    it('denies support identities on the operator and tenant mutation identities', async () => {
      for (const req of [support, impersonated]) {
        expect(await codeOf(() => domainPersistenceOperator(req))).toBe(
          ErrorCode.TENANT_SUPPORT_OPERATION_REQUIRED,
        );
        expect(await codeOf(() => domainPersistenceMutationActor(req))).toBe(
          ErrorCode.TENANT_SUPPORT_OPERATION_REQUIRED,
        );
      }
      expect(() =>
        assertNotCrossTenantSupport({ user: { sub: OPERATOR } }),
      ).not.toThrow();
    });

    it('denies provision, archive, restore and config write before the service runs', async () => {
      const provisioning = { provision: jest.fn(), status: jest.fn() };
      const lifecycle = { archive: jest.fn(), restore: jest.fn() };
      const platform = new TenantPlatformLifecycleController(
        provisioning as never,
        lifecycle as never,
      );
      const configs = { put: jest.fn() };
      const config = new TenantConfigController(configs as never, {} as never);
      const req = support as never;
      const calls = [
        () => platform.provision(req, dto),
        () => platform.archive(req, T1, {} as never),
        () => platform.restore(req, T1, {} as never),
        () => config.put(req, { key: 'k' } as never, {} as never),
      ];
      for (const call of calls) {
        expect(await codeOf(call)).toBe(
          ErrorCode.TENANT_SUPPORT_OPERATION_REQUIRED,
        );
      }
      expect(provisioning.provision).not.toHaveBeenCalled();
      expect(lifecycle.archive).not.toHaveBeenCalled();
      expect(lifecycle.restore).not.toHaveBeenCalled();
      expect(configs.put).not.toHaveBeenCalled();
    });
  });

  describe('BP-BLUEPRINT-0084-R01-AC-001 injected failure at every aggregate write', () => {
    it.each([
      'tenant',
      'organization',
      'school',
      'intent-commit',
      'invitation',
      'invitation-audit',
      'audit',
    ])(
      'failure at %s leaves no orphan and a retry returns one coherent bootstrap',
      async (step) => {
        const h = harness();
        h.control.fail = step;
        await expect(h.service.provision(OPERATOR, dto)).rejects.toThrow(step);
        expect(h.db).toMatchObject({
          tenants: [],
          organizations: [],
          schools: [],
          profiles: [],
          grants: [],
          invitations: [],
          audits: [],
        });
        expect(h.db.intents).toEqual([
          expect.objectContaining({ state: 'FAILED', tenant_id: null }),
        ]);

        h.control.fail = undefined;
        const done = await h.service.provision(OPERATOR, dto);
        expect(done).toMatchObject({
          state: 'COMMITTED',
          tenant_id: 'tenant-1',
          organization_ids: ['org-1'],
        });
        expect(h.db.tenants).toHaveLength(1);
        expect(h.db.organizations).toHaveLength(1);
        expect(h.db.schools).toHaveLength(1);
        expect(h.db.profiles).toEqual([]);
        expect(h.db.grants).toEqual([]);
        expect(h.db.invitations).toEqual([
          expect.objectContaining({ tenant_id: 'tenant-1', state: 'pending' }),
        ]);
        expect(h.ports.deliver).toHaveBeenCalledTimes(1);
      },
    );
  });
});
