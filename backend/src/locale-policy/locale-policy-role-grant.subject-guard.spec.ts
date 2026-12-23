/**
 * features/feature-24 LG-5, LG-6 (PROVISIONAL) for the subject operations. Their
 * routes are refused by admission while BP-ACADEMIC-SUBJECT-001 has PENDING
 * register cells, so who holds them is proved on the capability guard itself:
 * the real guard and reader over stored grant rows, for each real handler.
 */
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { LocalePolicyCapabilityGuard } from './locale-policy-capability.guard';
import { LocalePolicyCapabilityService } from './locale-policy-capability.service';
import { LocalePolicySubjectInForceController } from './locale-policy-subject-in-force.controller';
import { LocalePolicySubjectController } from './locale-policy-subject.controller';
import {
  hoursFromNow,
  type Row,
  table,
} from './locale-policy-stored-rows.spec-helper';

const TENANT = '00000000-0000-4000-8000-00000000000a';
const SCHOOL = '00000000-0000-4000-8000-0000000000c1';
const PERSON = '00000000-0000-4000-8000-0000000000d1';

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

async function ask(
  [, controller, handler]: (typeof HANDLERS)[number],
  grants: Row[],
  impersonated = false,
) {
  const moduleRef = await Test.createTestingModule({
    providers: [
      LocalePolicyCapabilityGuard,
      LocalePolicyCapabilityService,
      Reflector,
      {
        provide: PrismaService,
        useValue: {
          access_grants: table(grants),
          access_grant_revocations: table([]),
          organizations: table([
            {
              id: SCHOOL,
              tenant_id: TENANT,
              type: 'school',
              is_active: true,
              archived_at: null,
            },
          ]),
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
  return { admitted, scope: req.organizationScope };
}

describe.each(HANDLERS)('subject %s', (...handler) => {
  it("admits the administrator's role grant, for that school only", async () => {
    expect(await ask(handler, [grant('school_administrator')])).toEqual({
      admitted: true,
      scope: { tenantWide: false, organizationIds: [SCHOOL] },
    });
  });

  it.each<[string, Row[], boolean]>([
    ['no grant', [], false],
    ['a teacher', [grant('teacher')], false],
    [
      'an ended grant',
      [grant('school_administrator', { effective_to: hoursFromNow(-0.5) })],
      false,
    ],
    ['an impersonated session', [grant('school_administrator')], true],
  ])('refuses %s', async (_case, grants, impersonated) => {
    expect((await ask(handler, grants, impersonated)).admitted).toBe(false);
  });
});
