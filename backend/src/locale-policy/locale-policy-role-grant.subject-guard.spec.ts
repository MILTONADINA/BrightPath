import { localePolicyActor } from './locale-policy-request';
import { LocalePolicySubjectWriteCheck } from './locale-policy-subject-write-check';
/**
 * features/feature-24 LG-5, LG-6 (PROVISIONAL) for the subject operations. Their
 * routes are refused by admission while BP-ACADEMIC-SUBJECT-001 has PENDING
 * register cells, so who holds them is proved on the capability guard itself:
 * the real guard and reader over stored grant rows, for each real handler, and
 * the sibling-school refusal through the real controller and service behind it.
 */
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { LocalePolicyCapabilityGuard } from './locale-policy-capability.guard';
import { LocalePolicyCapabilityService } from './locale-policy-capability.service';
import { LocalePolicySubjectInForceController } from './locale-policy-subject-in-force.controller';
import { LocalePolicySubjectController } from './locale-policy-subject.controller';
import { LocalePolicySubjectService } from './locale-policy-subject.service';
import {
  hoursFromNow,
  type Row,
  table,
} from './locale-policy-stored-rows.spec-helper';

const TENANT = '00000000-0000-4000-8000-00000000000a';
const SCHOOL = '00000000-0000-4000-8000-0000000000c1';
const PERSON = '00000000-0000-4000-8000-0000000000d1';
const SIBLING = '00000000-0000-4000-8000-0000000000c2';
const OTHER_TENANT = '00000000-0000-4000-8000-00000000000b';
const RECORD = '00000000-0000-4000-8000-0000000000e1';
const INTENT = '00000000-0000-4000-8000-0000000000f1';

const grant = (role: string, overrides: Row = {}): Row => ({
  id: 'grant-1',
  tenant_id: TENANT,
  organization_id: SCHOOL,
  scope_kind: 'SCHOOL',
  principal_id: PERSON,
  granted_by: 'issuer',
  role,
  operations: [],
  purposes: [],
  mfa_condition: 'NONE',
  delegable: false,
  status: 'ACTIVE',
  effective_from: hoursFromNow(-1),
  effective_to: hoursFromNow(1),
  ...overrides,
});

const { create, supersede, archive, list, get } =
  LocalePolicySubjectController.prototype;
const HANDLERS = [
  ['create', LocalePolicySubjectController, create],
  ['supersede', LocalePolicySubjectController, supersede],
  ['archive', LocalePolicySubjectController, archive],
  ['list', LocalePolicySubjectController, list],
  ['by id', LocalePolicySubjectController, get],
  [
    'in force',
    LocalePolicySubjectInForceController,
    LocalePolicySubjectInForceController.prototype.inForce,
  ],
] as const;

/** What the person's stored rows hold; a role label only where a case asks. */
interface Held {
  grants?: Row[];
  revoked?: boolean;
  labelled?: boolean;
  impersonated?: boolean;
}

async function ask(
  [, controller, handler]: (typeof HANDLERS)[number],
  { grants = [], revoked, labelled, impersonated }: Held,
) {
  // No subject record may be read or written by a refused call.
  const records = jest.fn(() => Promise.resolve([]));
  const school = (id: string): Row => ({
    id,
    tenant_id: TENANT,
    type: 'school',
    is_active: true,
    archived_at: null,
  });
  const moduleRef = await Test.createTestingModule({
    controllers: [
      LocalePolicySubjectController,
      LocalePolicySubjectInForceController,
    ],
    providers: [
      LocalePolicyCapabilityGuard,
      LocalePolicyCapabilityService,
      LocalePolicySubjectService,
      {
        provide: LocalePolicySubjectWriteCheck,
        useValue: { actor: localePolicyActor },
      },
      Reflector,
      {
        provide: PrismaService,
        useValue: {
          access_grants: table(grants),
          access_grant_revocations: table(
            revoked ? [{ tenant_id: TENANT, grant_id: 'grant-1' }] : [],
          ),
          organizations: table([school(SCHOOL), school(SIBLING)]),
          user_roles: table(
            labelled
              ? [
                  {
                    tenant_id: TENANT,
                    organization_id: SCHOOL,
                    user_id: PERSON,
                    role: 'admin',
                  },
                ]
              : [],
          ),
          academic_subject_versions: {
            findFirst: records,
            findMany: records,
          },
          $transaction: records,
        },
      },
    ],
  }).compile();
  const req: { user: Row; organizationScope?: object } = {
    user: {
      sub: PERSON,
      tenant_id: TENANT,
      ...(impersonated && { impersonationSessionId: 'session' }),
    },
  };
  const context = new ExecutionContextHost([req], controller, handler);
  const admitted = await moduleRef
    .get(LocalePolicyCapabilityGuard)
    .canActivate(context)
    .catch(() => false);
  return {
    admitted,
    scope: req.organizationScope,
    req,
    controller: moduleRef.get(controller),
    records,
  };
}

/** The real handler, asked about one school, with a well-formed request. */
function call(
  name: string,
  controller: object,
  req: object,
  organizationId: string,
): Promise<unknown> {
  const at = { organization_id: organizationId };
  const write = {
    intent_id: INTENT,
    code: 'MATH',
    name: 'Mathematics',
    schema_variant_id: RECORD,
    effective_from: '2027-01-01',
    effective_to: '2027-01-01',
    base_version_no: 1,
  };
  const args: Record<string, unknown[]> = {
    create: [req, { ...write, ...at }, INTENT],
    supersede: [req, RECORD, at, write, INTENT],
    archive: [req, RECORD, at, write, INTENT],
    list: [req, at],
    'by id': [req, RECORD, at],
    'in force': [req, at],
  };
  const method = { 'by id': 'get', 'in force': 'inForce' }[name] ?? name;
  const handlers = controller as Record<
    string,
    (...values: unknown[]) => unknown
  >;
  return Promise.resolve().then(() =>
    handlers[method].apply(controller, args[name]),
  );
}

describe.each(HANDLERS)('subject %s', (...handler) => {
  const administrator = grant('school_administrator');

  it("admits the administrator's role grant, for that school only", async () => {
    const { admitted, scope } = await ask(handler, {
      grants: [administrator],
    });
    expect({ admitted, scope }).toEqual({
      admitted: true,
      scope: { tenantWide: false, organizationIds: [SCHOOL] },
    });
  });

  it('answers a sibling school as not found and touches no record', async () => {
    const asked = await ask(handler, { grants: [administrator] });
    await expect(
      call(handler[0], asked.controller, asked.req, SIBLING),
    ).rejects.toMatchObject({ status: 404 });
    expect(asked.records).not.toHaveBeenCalled();
  });

  it.each<[string, Held]>([
    ['no grant', {}],
    ['a person with an admin role label and no grant', { labelled: true }],
    ['a teacher', { grants: [grant('teacher')] }],
    ['a finance approver', { grants: [grant('finance_approver')] }],
    [
      'a named grant of another kind of capability',
      {
        grants: [
          grant('school_administrator', {
            role: null,
            operations: ['academic.subject.write'],
          }),
        ],
      },
    ],
    [
      'a grant of another tenant',
      {
        grants: [grant('school_administrator', { tenant_id: OTHER_TENANT })],
      },
    ],
    [
      'an ended grant',
      {
        grants: [
          grant('school_administrator', { effective_to: hoursFromNow(-0.5) }),
        ],
      },
    ],
    ['a revoked grant', { grants: [administrator], revoked: true }],
    [
      'an impersonated session',
      { grants: [administrator], impersonated: true },
    ],
  ])('refuses %s', async (_case, held) => {
    expect((await ask(handler, held)).admitted).toBe(false);
  });
});
