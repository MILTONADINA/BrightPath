import type { ExecutionContext, INestApplication } from '@nestjs/common';
import { ContextIdFactory, Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { approverOperation } from '../approver-grants/approver-families';
import {
  OTHER,
  PERSON,
  SCHOOL,
  SIBLING,
  TENANT,
  world,
} from '../approver-grants/approver-grants.spec-helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { EncryptionService } from '../common/encryption.service';
import { ReleaseAdmissionGuard } from '../common/guards/release-admission.guard';
import { PrismaService } from '../prisma/prisma.service';
import { AlumniDispatchWorker } from './alumni-dispatch-worker.helper';
import { AlumniModule } from './alumni.module';
import { AlumniCostApprovalController } from './governed-policies/cost-approval.controller';
import { AlumniDirectoryDisclosurePolicyController } from './governed-policies/directory-disclosure-policy.controller';
import { requireIndependentApprover } from './governed-policies/governed-policy-helper';
import {
  ALUMNI_POLICY_PORTS,
  type AlumniPolicyPorts,
  type PolicyFamily,
} from './governed-policies/governed-policy.ports';

// The "no listed nomination family" cases hold the closed list without the two
// names approver-grants round 4 adds, before and after it joins.
jest.mock('../approver-grants/approver-families', () => {
  const actual = jest.requireActual<
    typeof import('../approver-grants/approver-families')
  >('../approver-grants/approver-families');
  return {
    ...actual,
    APPROVER_FAMILIES: actual.APPROVER_FAMILIES.filter(
      (family: string) =>
        family !== 'alumni.directory_disclosure' &&
        family !== 'alumni.cost_owner',
    ),
  };
});

const POLICY_CONTROLLERS = [
  AlumniDirectoryDisclosurePolicyController,
  AlumniCostApprovalController,
];

/** Only what other modules own is mocked; a missing alumni provider still fails. */
const outsideThisModule = (token: unknown) =>
  /Alumni|ALUMNI|NamedApprover|NAMED_APPROVER/.test(
    typeof token === 'function' ? token.name : String(token),
  )
    ? undefined
    : {};

async function compiled(w = world()) {
  const module = await Test.createTestingModule({ imports: [AlumniModule] })
    .useMocker(outsideThisModule)
    .overrideProvider(PrismaService)
    .useValue(w.prisma)
    // Needs a real key from the environment; no test here encrypts.
    .overrideProvider(EncryptionService)
    .useValue({})
    .compile();
  const context = ContextIdFactory.create();
  module.registerRequestByContextId({ user: { tenant_id: TENANT } }, context);
  return {
    module,
    context,
    ports: () =>
      module.resolve<AlumniPolicyPorts>(ALUMNI_POLICY_PORTS, context, {
        strict: false,
      }),
  };
}

const name = (w: ReturnType<typeof world>) =>
  w.nominated({ operations: [approverOperation('alumni.quiet_hours')] });
const actor = (userId: string) => ({
  tenantId: TENANT,
  organizationId: SCHOOL,
  userId,
});

describe('AlumniModule wiring (feature 45, feature 47 FR-007)', () => {
  it.each(POLICY_CONTROLLERS)(
    'AC2 compiles with its real providers and resolves %p',
    async (controller) => {
      const { module, context } = await compiled();
      const resolved = await module.resolve<object>(controller, context, {
        strict: false,
      });
      expect(resolved).toBeInstanceOf(controller);
      await module.close();
    },
  );

  it('AC2 the dispatch worker stays resolvable outside a request', async () => {
    const { module } = await compiled();
    expect(module.get(AlumniDispatchWorker)).toBeInstanceOf(
      AlumniDispatchWorker,
    );
    await module.close();
  });

  it('AC3 quiet hours admits the person the school named and refuses the drafter', async () => {
    const w = world();
    name(w);
    const { module, ports } = await compiled(w);
    const deps = {
      prisma: w.prisma,
      audit: { logAwait: jest.fn().mockResolvedValue(undefined) },
      ports: await ports(),
    };
    const decide = (userId: string, drafter: string) =>
      requireIndependentApprover(
        deps,
        actor(userId),
        { actor_id: drafter },
        'alumni.quiet_hours',
      );
    await expect(decide(PERSON, OTHER)).resolves.toBeUndefined();
    await expect(decide(OTHER, PERSON)).rejects.toMatchObject({
      response: { code: 'ALUMNI_POLICY_NAMED_APPROVER_REQUIRED' },
    });
    await expect(decide(PERSON, PERSON)).rejects.toMatchObject({
      response: { code: 'ALUMNI_POLICY_SELF_APPROVAL' },
    });
    await expect(
      deps.ports.isNamedApprover(SIBLING, 'alumni.quiet_hours', PERSON),
    ).resolves.toBe(false);
    await module.close();
  });

  it.each<PolicyFamily>(['alumni.directory_disclosure', 'alumni.cost_owner'])(
    'AC3 %s has no listed nomination family and keeps refusing',
    async (family) => {
      const w = world();
      name(w);
      const { module, ports } = await compiled(w);
      await expect(
        (await ports()).isNamedApprover(SCHOOL, family, PERSON),
      ).resolves.toBe(false);
      expect(w.db.access_grants.findMany).not.toHaveBeenCalled();
      await module.close();
    },
  );

  it('AC3 quiet hours: only the named approver prepares; other operations stay refused', async () => {
    const w = world();
    name(w);
    const { module, ports } = await compiled(w);
    const bound = await ports();
    await expect(bound.admitted(actor(PERSON), 'op')).resolves.toBe(false);
    // J173 has no preparer capability: the named approver prepares, nobody else.
    await expect(
      bound.canPreparePolicy(actor(PERSON), 'alumni.quiet_hours'),
    ).resolves.toBe(true);
    await expect(
      bound.canPreparePolicy(actor(OTHER), 'alumni.quiet_hours'),
    ).resolves.toBe(false);
    await expect(
      bound.actingOrganizationId(TENANT, PERSON, 'alumni.quiet_hours'),
    ).resolves.toBe(SCHOOL);
    await expect(
      bound.actingOrganizationId(TENANT, OTHER, 'alumni.quiet_hours'),
    ).resolves.toBeNull();
    await module.close();
  });
});

describe('AlumniModule new routes', () => {
  let app: INestApplication;

  beforeAll(async () => {
    // The whole module over HTTP with its real guards and policy ports; only
    // the session guard is stubbed. The holder has access_grants rows only.
    const w = world();
    name(w);
    const module = await Test.createTestingModule({ imports: [AlumniModule] })
      .useMocker(outsideThisModule)
      .overrideProvider(PrismaService)
      .useValue(w.prisma)
      // Needs a real key from the environment; no test here encrypts.
      .overrideProvider(EncryptionService)
      .useValue({})
      .overrideGuard(SupabaseGuard)
      .useValue({
        canActivate: (context: ExecutionContext) => {
          context.switchToHttp().getRequest<{ user: object }>().user = {
            sub: PERSON,
            tenant_id: TENANT,
          };
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  const ID = '00000000-0000-4000-8000-0000000000d1';

  // The GETs also prove that no ':id' route shadows either list.
  it.each([
    ['get', 'directory-disclosure-policies'],
    ['post', 'directory-disclosure-policies'],
    ['post', `directory-disclosure-policies/${ID}/publish`],
    ['get', 'cost-owner-approvals'],
    ['post', 'cost-owner-approvals'],
    ['post', 'cost-owner-approvals/revocations'],
    ['post', `cost-owner-approvals/${ID}/approve`],
  ] as const)(
    'AC2 %s /alumni/%s admits no grant-only holder in shipped wiring',
    async (method, path) => {
      const answer = await request(app.getHttpServer())[method](
        `/alumni/${path}`,
      );
      expect(answer.status).toBe(403);
      expect(answer.body).toMatchObject({
        code: 'ALUMNI_POLICY_SCHOOL_NOT_GRANTED',
      });
    },
  );

  it.each([
    [AlumniDirectoryDisclosurePolicyController, 'propose'],
    [AlumniDirectoryDisclosurePolicyController, 'publish'],
    [AlumniDirectoryDisclosurePolicyController, 'list'],
    [AlumniCostApprovalController, 'request'],
    [AlumniCostApprovalController, 'revoke'],
    [AlumniCostApprovalController, 'approve'],
    [AlumniCostApprovalController, 'list'],
  ])('AC2 %p %s is refused in a release runtime', (controller, method) => {
    const before = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    try {
      const handler = Object.getOwnPropertyDescriptor(
        controller.prototype,
        method,
      )?.value as () => void;
      expect(handler).toEqual(expect.any(Function));
      const context = new ExecutionContextHost([], controller, handler);
      expect(() =>
        new ReleaseAdmissionGuard(new Reflector()).canActivate(context),
      ).toThrow();
    } finally {
      process.env.NODE_ENV = before;
    }
  });
});
