import 'reflect-metadata';
import request = require('supertest');
import { type INestApplication } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { authorizeRoleRows } from '../auth/authorization-snapshot.helper';
import { ROLES_KEY } from '../auth/roles.decorator';
import type { AppRole } from '../auth/app-roles';
import { values as researchValues } from './examination-policies/policy-test.spec-helper';
import { ExaminationPoliciesService } from './examination-policies/examination-policies.service';
import { UniversityPolicyLifecycleService } from './registration-policies/policy-lifecycle.service';
import {
  ids,
  lifecycleApp,
  registrationValues,
} from './university-lifecycles-http.spec-helper';
import { UniversityResearchPoliciesController } from './university-research-policies.controller';
import { UniversityRegistrationPoliciesController } from './university-registration-policies.controller';
import { UniversityResearchDecisionsController } from './university-research-decisions.controller';
import { UniversityQualificationPoliciesController } from './university-qualification-policies.controller';
import { UniversityQualificationFactsController } from './university-qualification-facts.controller';
import { universityTestRequest } from './university-test-context.spec-helper';
import { universityAuthorizationContext } from './university-authorization-context.helper';

jest.mock('../audit/integrity/audit-legacy-with-fact.helper', () => ({
  writeAuditWithFact: jest.fn().mockResolvedValue({ id: 'audit-one' }),
}));

let app: INestApplication | undefined;
afterEach(async () => {
  if (app) await app.close();
  app = undefined;
});

/** Role rows: what the caller holds, and in which school. */
const REFUSED = [
  ['a student of the school', [['student', ids.school]]],
  ['a parent of the school', [['parent', ids.school]]],
  ['a lecturer of the school', [['lecturer', ids.school]]],
  [
    'an administrator of another school who is a student here',
    [
      ['admin', ids.sibling],
      ['student', ids.school],
    ],
  ],
] as const;
const ALLOWED = [
  ['an administrator of the school', [['admin', ids.school]]],
  ['a registrar of the school', [['registrar', ids.school]]],
  ['a tenant-wide vice chancellor', [['vice_chancellor', null]]],
] as const;

function actor(rows: readonly (readonly [string, string | null])[]) {
  const req = universityTestRequest(ids.tenant, ids.author);
  req.authorizedRoleRows = rows.map(([role, organization_id]) => ({
    role,
    organization_id,
  }));
  return {
    ...universityAuthorizationContext(req),
    mfaVerified: false,
    impersonated: false,
  };
}
function research() {
  return {
    organizationId: ids.school,
    programmeId: ids.programme,
    family: 'decision_vocabularies' as const,
    transition: 'draft' as const,
    intentId: '90000000-0000-4000-8000-000000000001',
    expectedHeadId: null,
    draftId: null,
    values: researchValues.decision_vocabularies,
    reason: 'Review',
    evidence: [{ reference: 'minutes', provenance: 'register' }],
    validFrom: new Date('2030-01-02T00:00:00Z'),
    validTo: null,
  };
}
function registration() {
  return {
    organization_id: ids.school,
    programme_key: '',
    family: 'workload' as const,
    base_id: null,
    intent_id: 'draft-one',
    reason: 'Review',
    evidence: ['minutes'],
    effective_from: new Date('2030-01-02T00:00:00Z'),
    effective_to: new Date('2031-01-01T00:00:00Z'),
    values: registrationValues.workload,
  };
}

it.each(REFUSED)(
  'the service refuses a draft from %s and writes nothing',
  async (_label, rows) => {
    const f = await lifecycleApp();
    app = f.app;
    const examinations = await f.module.resolve(ExaminationPoliciesService);
    await expect(
      examinations.transition(actor(rows), research()),
    ).rejects.toMatchObject({
      response: { code: 'UNIVERSITY_POLICY_PROPOSER_REQUIRED' },
    });
    const policies = await f.module.resolve(
      UniversityPolicyLifecycleService,
      undefined,
      {
        strict: false,
      },
    );
    await expect(
      policies.draft(actor(rows), registration()),
    ).rejects.toMatchObject({
      response: { code: 'UNIVERSITY_POLICY_PROPOSER_REQUIRED' },
    });
    expect(f.db.tables.research_policy_events ?? []).toHaveLength(0);
    expect(f.db.tables.tertiary_policy_facts ?? []).toHaveLength(0);
  },
);

it.each(ALLOWED)(
  'the service accepts a draft from %s',
  async (_label, rows) => {
    const f = await lifecycleApp();
    app = f.app;
    const examinations = await f.module.resolve(ExaminationPoliciesService);
    await expect(
      examinations.transition(actor(rows), research()),
    ).resolves.toMatchObject({ transition: 'draft' });
    const policies = await f.module.resolve(
      UniversityPolicyLifecycleService,
      undefined,
      {
        strict: false,
      },
    );
    await expect(
      policies.draft(actor(rows), registration()),
    ).resolves.toMatchObject({ fact: { kind: 'draft' } });
  },
);

/** RolesGuard's own two inputs: the reflected route roles and its row filter. */
function admitted(
  controller: new (...args: never[]) => object,
  method: string,
  role: string,
): boolean {
  const handler = Object.getOwnPropertyDescriptor(controller.prototype, method)
    ?.value as () => void;
  const required = new Reflector().getAllAndOverride<AppRole[]>(ROLES_KEY, [
    handler,
    controller,
  ]);
  return (
    authorizeRoleRows([{ role, organization_id: ids.school }], required)
      .authorizedRoleRows.length > 0
  );
}

it.each([
  UniversityResearchPoliciesController,
  UniversityRegistrationPoliciesController,
])('%p: only proposer roles reach the draft route', (controller) => {
  for (const role of ['student', 'parent', 'lecturer'])
    expect([role, admitted(controller, 'draft', role)]).toEqual([role, false]);
  for (const role of [
    'admin',
    'registrar',
    'vice_chancellor',
    'deputy_vice_chancellor',
  ])
    expect([role, admitted(controller, 'draft', role)]).toEqual([role, true]);
});

it.each([
  UniversityResearchPoliciesController,
  UniversityRegistrationPoliciesController,
  UniversityResearchDecisionsController,
  UniversityQualificationPoliciesController,
  UniversityQualificationFactsController,
])('%p: no route admits a student or a parent', (controller) => {
  const routes = Object.getOwnPropertyNames(controller.prototype).filter(
    (name) =>
      Reflect.hasMetadata(
        'path',
        Object.getOwnPropertyDescriptor(controller.prototype, name)
          ?.value as object,
      ),
  );
  expect(routes.length).toBeGreaterThan(1);
  for (const name of routes) {
    for (const role of ['student', 'parent', 'vendor', 'platform_admin'])
      expect([name, role, admitted(controller, name, role)]).toEqual([
        name,
        role,
        false,
      ]);
    expect([name, admitted(controller, name, 'admin')]).toEqual([name, true]);
  }
});

it('the draft routes refuse a role held elsewhere with the stable code over HTTP', async () => {
  const f = await lifecycleApp();
  app = f.app;
  for (const [path, body] of [
    [
      'research-policies/decision_vocabularies',
      {
        organization_id: ids.school,
        programme_id: ids.programme,
        intent_id: '90000000-0000-4000-8000-000000000002',
        reason: 'Review',
        evidence: [{ reference: 'minutes', provenance: 'register' }],
        valid_from: '2030-01-02T00:00:00Z',
        values: researchValues.decision_vocabularies,
      },
    ],
    [
      'registration-policies/workload',
      {
        ...registration(),
        family: undefined,
        base_id: undefined,
      },
    ],
  ] as const) {
    const response = await request(f.app.getHttpServer())
      .post(`/university/governance/${path}/drafts`)
      .set('x-test-role', 'student')
      .send(body);
    expect([response.status, response.body.code]).toEqual([
      403,
      'UNIVERSITY_POLICY_PROPOSER_REQUIRED',
    ]);
  }
});
