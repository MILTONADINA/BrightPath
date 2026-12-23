import { ContextIdFactory, ModulesContainer } from '@nestjs/core';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { Test } from '@nestjs/testing';
import { PrismaService } from '../prisma/prisma.service';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import {
  requireSchoolNamedApprover,
  schoolNamedApprover,
} from '../approver-grants/named-approver-check.helper';
import { UniversityModule } from './university.module';
import { UniversityResearchPoliciesController } from './university-research-policies.controller';
import { UniversityRegistrationPoliciesController } from './university-registration-policies.controller';
import { UniversityResearchDecisionsController } from './university-research-decisions.controller';
import { UniversityQualificationPoliciesController } from './university-qualification-policies.controller';
import { UniversityQualificationFactsController } from './university-qualification-facts.controller';
import { UniversityLifecyclesModule } from './university-lifecycles.module';
import { PolicyApproverPort } from './examination-policies/policy-approver.port';
import { POLICY_FAMILIES as RESEARCH_FAMILIES } from './examination-policies/policy-values.helper';
import { POLICY_FAMILIES as REGISTRATION_FAMILIES } from './registration-policies/policy-contract';
import { QualificationApproverPort } from './qualifications/qualification-authority.helper';
import { QUALIFICATION_FAMILIES } from './qualifications/qualification-contract';
import {
  ids,
  lifecycleDatabase,
} from './university-lifecycles-http.spec-helper';
import { universityTestRequest } from './university-test-context.spec-helper';
import { asTx } from '../common/testing/prisma-double.spec-helper';
import {
  ResearchPolicyNamedApprover,
  QualificationNamedApprover,
} from './university-named-approver.adapters';
import { UniversityPolicyLifecycleService } from './registration-policies/policy-lifecycle.service';
import { registrationPolicyView } from './university-lifecycle-http.helper';
import { universityTestContext } from './university-test-context.spec-helper';

it('UniversityModule registers every governance controller of the lifecycles', () => {
  expect(
    Reflect.getMetadata(MODULE_METADATA.CONTROLLERS, UniversityModule),
  ).toEqual(
    expect.arrayContaining([
      UniversityResearchPoliciesController,
      UniversityRegistrationPoliciesController,
      UniversityResearchDecisionsController,
      UniversityQualificationPoliciesController,
      UniversityQualificationFactsController,
    ]),
  );
});

const families = [
  ...RESEARCH_FAMILIES,
  ...REGISTRATION_FAMILIES.map((family) => `tertiary.policy.${family}`),
  ...QUALIFICATION_FAMILIES.flatMap((family) => [
    family,
    `${family}.policy`,
    `${family}.read`,
  ]),
  'university.research_panels',
  'university.research_capabilities',
];
it('UniversityModule imports the lifecycle providers and the shared approver module is instantiated exactly once', async () => {
  expect(
    Reflect.getMetadata(MODULE_METADATA.IMPORTS, UniversityModule),
  ).toContain(UniversityLifecyclesModule);
  const db = lifecycleDatabase();
  const module = await Test.createTestingModule({
    imports: [UniversityLifecyclesModule],
  })
    .overrideProvider(PrismaService)
    .useValue(db.prisma)
    .compile();
  try {
    const modules = module.get(ModulesContainer);
    expect(
      [...modules.values()].filter(
        (entry) => entry.metatype === ApproverGrantsModule,
      ),
    ).toHaveLength(1);
    const context = ContextIdFactory.create();
    module.registerRequestByContextId(
      universityTestRequest(ids.tenant, ids.publisher, 'admin', ids.school),
      context,
    );
    expect(await module.resolve(PolicyApproverPort, context)).toBeInstanceOf(
      ResearchPolicyNamedApprover,
    );
    expect(
      await module.resolve(QualificationApproverPort, context),
    ).toBeInstanceOf(QualificationNamedApprover);
    expect(await module.resolve(NamedApproverService, context)).toBeInstanceOf(
      NamedApproverService,
    );
  } finally {
    await module.close();
  }
});
it.each(families)(
  '%s is a real independently issued nomination, never a legacy operation or role grant',
  async (family) => {
    const db = lifecycleDatabase();
    const module = await Test.createTestingModule({
      imports: [UniversityLifecyclesModule],
    })
      .overrideProvider(PrismaService)
      .useValue(db.prisma)
      .compile();
    try {
      const context = ContextIdFactory.create();
      module.registerRequestByContextId(
        universityTestRequest(ids.tenant, ids.publisher, 'admin', ids.school),
        context,
      );
      const research = await module.resolve(PolicyApproverPort, context);
      const qualification = await module.resolve(
        QualificationApproverPort,
        context,
      );
      const named = await module.resolve(NamedApproverService, context);
      const tx = asTx(db.prisma);
      const researchFamily = RESEARCH_FAMILIES.find(
        (value) => value === family,
      );
      const check = () =>
        researchFamily
          ? research.isNamedApprover(
              ids.school,
              researchFamily,
              ids.publisher,
              ids.tenant,
              tx,
            )
          : family.startsWith('tertiary.policy.') ||
              family.startsWith('university.research_')
            ? requireSchoolNamedApprover(tx, {
                tenantId: ids.tenant,
                organizationId: ids.school,
                family,
                personId: ids.publisher,
                at: new Date(),
              })
            : qualification.isNamedApprover(
                ids.school,
                family,
                ids.publisher,
                ids.tenant,
                tx,
              );
      await expect(check()).rejects.toMatchObject({
        response: {
          code: 'APPROVER_NOT_NAMED_YET',
          next_action: 'invite_and_name_approver',
          family,
        },
      });
      db.nominate(family);
      expect(await check()).toBeTruthy();
      expect(
        await named.isNamedApprover(ids.sibling, family, ids.publisher),
      ).toBe(false);
      await expect(
        qualification.isNamedApprover(
          ids.school,
          family,
          ids.publisher,
          ids.foreign,
          tx,
        ),
      ).rejects.toMatchObject({ response: { code: 'APPROVER_NOT_NAMED' } });
      const grant = db.tables.access_grants[0];
      grant.operations = [`legacy.${family}`];
      await expect(check()).rejects.toMatchObject({
        response: { code: 'APPROVER_NOT_NAMED_YET' },
      });
      grant.operations = [`school.named_approver.${family}`];
      grant.granted_by = ids.publisher;
      await expect(check()).rejects.toMatchObject({
        response: { code: 'APPROVER_NOT_NAMED_YET' },
      });
      grant.granted_by = ids.issuer;
      grant.mfa_condition = 'REQUIRED';
      await expect(check()).rejects.toMatchObject({
        response: { code: 'APPROVER_NOT_NAMED_YET' },
      });
      grant.mfa_condition = 'NONE';
      db.tables.access_grant_revocations = [
        {
          tenant_id: ids.tenant,
          organization_id: ids.school,
          grant_id: grant.id,
          revoked_at: new Date(0),
        },
      ];
      await expect(check()).rejects.toMatchObject({
        response: { code: 'APPROVER_NOT_NAMED_YET' },
      });
    } finally {
      await module.close();
    }
  },
);
it('the request-scoped binding uses the provided transaction, not a stale root snapshot', async () => {
  const current = lifecycleDatabase();
  const stale = lifecycleDatabase();
  stale.nominate('staff_research_qualification');
  const request = { user: { tenant_id: ids.tenant } };
  const adapter = new QualificationNamedApprover(
    new NamedApproverService(stale.prisma, request),
    request,
  );
  await expect(
    adapter.isNamedApprover(
      ids.school,
      'staff_research_qualification',
      ids.publisher,
      ids.tenant,
      asTx(current.prisma),
    ),
  ).rejects.toMatchObject({ response: { code: 'APPROVER_NOT_NAMED_YET' } });
  current.nominate('staff_research_qualification');
  stale.tables.access_grants = [];
  await expect(
    adapter.isNamedApprover(
      ids.school,
      'staff_research_qualification',
      ids.publisher,
      ids.tenant,
      asTx(current.prisma),
    ),
  ).resolves.toBe(true);
});
it('refuses missing authenticated tenant and invalid evaluation time before reading nominations', async () => {
  const db = lifecycleDatabase();
  for (const change of [{ tenantId: '' }, { at: new Date('invalid') }]) {
    expect(
      await schoolNamedApprover(db.prisma, {
        tenantId: ids.tenant,
        organizationId: ids.school,
        family: 'university.research_panels',
        personId: ids.publisher,
        at: new Date(),
        ...change,
      }),
    ).toEqual({ code: 'APPROVER_NOT_NAMED', grant: null });
  }
});
it('a malformed persisted family cannot be projected as an institution policy', async () => {
  const db = lifecycleDatabase();
  const service = new UniversityPolicyLifecycleService(db.prisma);
  const { fact } = await service.draft(
    {
      ...universityTestContext(ids.tenant, ids.author, 'admin', ids.school),
      mfaVerified: false,
      impersonated: false,
    },
    {
      family: 'workload',
      organization_id: ids.school,
      programme_key: '',
      base_id: null,
      intent_id: 'draft-invalid-family',
      reason: 'Institution review',
      evidence: ['minutes-one'],
      effective_from: new Date('2099-01-01Z'),
      effective_to: new Date('2099-02-01Z'),
      values: { max_courses: 3, max_credit_hundredths: 900 },
    },
  );
  expect(() => registrationPolicyView({ ...fact, family: 'unknown' })).toThrow(
    'Unexpected registration policy family',
  );
});
