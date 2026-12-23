import 'reflect-metadata';
import { Test, type TestingModule } from '@nestjs/testing';
import { ContextIdFactory, ModulesContainer } from '@nestjs/core';
import { MODULE_METADATA } from '@nestjs/common/constants';
import { PrismaService } from '../prisma/prisma.service';
import { ApproverGrantsModule } from '../approver-grants/approver-grants.module';
import { ApproverGrantsService } from '../approver-grants/approver-grants.service';
import { NamedApproverService } from '../approver-grants/named-approver.service';
import { approverOperation } from '../approver-grants/approver-families';
import {
  world,
  actor,
  input,
  TENANT,
  SCHOOL,
  PERSON,
  ADMIN,
  FOREIGN,
  SIBLING,
} from '../approver-grants/approver-grants.spec-helper';
import { LmsModule } from './lms.module';
import { LmsOfflineExperienceModule } from './lms-offline-experience.module';
import { LmsGovernanceModule } from './governance/lms-governance.module';
import { LmsGovernanceService } from './governance/lms-governance.service';
import { LMS_GOVERNANCE_APPROVERS } from './governance/lms-governance.contract';
import { LmsAccessGrantsModule } from './access-grants/lms-access-grants.module';
import { LmsAccessPolicyService } from './access-grants/access-policy.service';
import { LmsGuardianGrantService } from './access-grants/guardian-grant.service';
import { LmsAccommodationGrantService } from './access-grants/accommodation-grant.service';
import { LmsChannelAuthorizationService } from './access-grants/channel-authorization.service';
import { LmsEvidenceModule } from './evidence/lms-evidence.module';
import { LmsEvidenceWriter } from './evidence/lms-evidence-write.helper';
import { LmsDiscussionPolicyLifecycleService } from './evidence/lms-discussion-policy-lifecycle.service';
import { LmsCompletionEvidenceLifecycleService } from './evidence/lms-completion-evidence-lifecycle.service';
import { LmsMeasurementEvidenceLifecycleService } from './evidence/lms-measurement-evidence-lifecycle.service';
import { LmsMediaRepresentationLifecycleService } from './evidence/lms-media-representation-lifecycle.service';
import {
  LMS_APPROVER_FAMILIES,
  LmsLifecycleApprovers,
  LmsLifecycleEvidenceAuthority,
} from './lms-lifecycle-approvers';

// Not yet on the closed list: see wave-f-families.spec-helper.
jest.mock('../approver-grants/approver-families', () =>
  jest
    .requireActual<typeof import('../wiring/wave-f-families.spec-helper')>(
      '../wiring/wave-f-families.spec-helper',
    )
    .familiesWith(
      'lms.transfer_limits',
      'lms.measurement_evidence',
      'lms.media_representations',
    ),
);

const governanceFamilies = [
  'lms_external_resource_registry',
  'lms_transfer_limits',
] as const;
const accessFamilies = ['lms_guardian_material', 'lms_accommodation'] as const;
const evidenceFamilies = [
  'discussion',
  'completion',
  'measurement',
  'media',
] as const;
const expectedFamilies = {
  lms_external_resource_registry: 'lms.external_resources',
  lms_transfer_limits: 'lms.transfer_limits',
  lms_guardian_material: 'lms.guardian_access',
  lms_accommodation: 'lms.accommodations',
  discussion: 'lms.discussion_policy',
  completion: 'lms.completion_evidence',
  measurement: 'lms.measurement_evidence',
  media: 'lms.media_representations',
};

describe('LMS joined lifecycle registration and real approver bindings', () => {
  let module: TestingModule;
  let w: ReturnType<typeof world>;
  let context: ReturnType<typeof ContextIdFactory.create>;

  beforeEach(async () => {
    w = world();
    module = await Test.createTestingModule({
      imports: [LmsGovernanceModule, LmsAccessGrantsModule, LmsEvidenceModule],
    })
      .overrideProvider(PrismaService)
      .useValue(w.prisma)
      .compile();
    context = ContextIdFactory.create();
    module.registerRequestByContextId({ user: { tenant_id: TENANT } }, context);
  });
  afterEach(async () => module.close());

  it('registers the parts under LMS, shares evidence with offline, and instantiates the grant module once', async () => {
    const imports: unknown[] = Reflect.getMetadata(
      MODULE_METADATA.IMPORTS,
      LmsModule,
    );
    expect(imports).toEqual(
      expect.arrayContaining([
        LmsGovernanceModule,
        LmsAccessGrantsModule,
        LmsEvidenceModule,
      ]),
    );
    expect(LMS_APPROVER_FAMILIES).toEqual(expectedFamilies);
    const offlineImports: unknown[] = Reflect.getMetadata(
      MODULE_METADATA.IMPORTS,
      LmsOfflineExperienceModule,
    );
    expect(offlineImports).toContain(LmsEvidenceModule);
    const modules = module.get(ModulesContainer);
    expect(
      [...modules.values()].filter(
        (entry) => entry.metatype === ApproverGrantsModule,
      ),
    ).toHaveLength(1);
    for (const service of [
      LmsAccessPolicyService,
      LmsGuardianGrantService,
      LmsAccommodationGrantService,
      LmsGovernanceService,
      LmsEvidenceWriter,
      LmsDiscussionPolicyLifecycleService,
      LmsCompletionEvidenceLifecycleService,
      LmsMeasurementEvidenceLifecycleService,
      LmsMediaRepresentationLifecycleService,
    ]) {
      expect(await module.resolve(service, context)).toBeInstanceOf(service);
    }
    expect(module.get(LmsChannelAuthorizationService)).toBeInstanceOf(
      LmsChannelAuthorizationService,
    );
    expect(await module.resolve(LMS_GOVERNANCE_APPROVERS, context)).toBe(
      await module.resolve(LmsLifecycleApprovers, context),
    );
  });

  for (const family of [...governanceFamilies, ...accessFamilies]) {
    it(`binding mutation sentinel: ${family} uses only its real school nomination`, async () => {
      const check = await module.resolve(LmsLifecycleApprovers, context);
      await expect(
        check.isNamedApprover(SCHOOL, family, PERSON),
      ).rejects.toMatchObject({
        response: {
          code: 'APPROVER_NOT_NAMED_YET',
          recovery: {
            action: 'INVITE_AND_NAME_APPROVER',
            family: expectedFamilies[family],
          },
        },
      });
      w.nominated({
        operations: [approverOperation(expectedFamilies[family])],
        effective_to: null,
      });
      await expect(
        check.isNamedApprover(SCHOOL, family, PERSON, w.tx),
      ).resolves.toBe(true);
      await expect(
        check.isNamedApprover(SCHOOL, family, ADMIN),
      ).rejects.toMatchObject({
        response: { code: 'APPROVER_NOT_NAMED' },
      });
      await expect(
        check.isNamedApprover(SIBLING, family, PERSON),
      ).rejects.toMatchObject({
        response: { code: 'APPROVER_NOT_NAMED_YET' },
      });
      expect(w.db.$executeRaw).toHaveBeenCalled();
    });
  }

  for (const family of evidenceFamilies) {
    it(`binding mutation sentinel: ${family} uses the same tenant-bound transaction`, async () => {
      const check = await module.resolve(
        LmsLifecycleEvidenceAuthority,
        context,
      );
      await expect(
        check.isNamedApprover(SCHOOL, family, PERSON, TENANT, w.tx),
      ).rejects.toMatchObject({
        response: {
          code: 'APPROVER_NOT_NAMED_YET',
          recovery: {
            action: 'INVITE_AND_NAME_APPROVER',
            family: expectedFamilies[family],
          },
        },
      });
      w.nominated({
        operations: [approverOperation(expectedFamilies[family])],
        effective_to: null,
      });
      await expect(
        check.isNamedApprover(SCHOOL, family, PERSON, TENANT, w.tx),
      ).resolves.toBe(true);
      await expect(
        check.isNamedApprover(SCHOOL, family, PERSON, FOREIGN, w.tx),
      ).rejects.toMatchObject({
        response: { code: 'APPROVER_NOT_NAMED' },
      });
      expect(w.db.$executeRaw).toHaveBeenCalled();
    });
  }

  it('does not grant school approval authority over a release-owned capability projection', async () => {
    const check = await module.resolve(LmsLifecycleApprovers, context);
    await expect(
      check.isNamedApprover(SCHOOL, 'lms_capability_profile', PERSON),
    ).resolves.toBe(false);
    expect(w.db.access_grants.findMany).not.toHaveBeenCalled();
  });

  it.each([
    'lms.transfer_limits',
    'lms.measurement_evidence',
    'lms.media_representations',
  ])(
    'issues the new closed family %s through the existing issuer, never a new grant ledger',
    async (family) => {
      const issuer = module.get(ApproverGrantsService);
      const at = new Date();
      await issuer.issue(
        actor(),
        input({
          family,
          effectiveFrom: at,
          effectiveTo: new Date(at.getTime() + 60000),
        }),
        at,
      );
      const named = await module.resolve(NamedApproverService, context);
      // The adapter takes no time; the database clock is moved to the issue time.
      w.clock.now = at;
      await expect(named.isNamedApprover(SCHOOL, family, PERSON)).resolves.toBe(
        true,
      );
      expect(w.db.access_grant_events.rows).toHaveLength(1);
      expect(w.db.audit_logs.rows).toHaveLength(1);
    },
  );

  it('does not reuse a request-scoped tenant between requests', async () => {
    w.nominated({
      operations: [approverOperation('lms.guardian_access')],
      effective_to: null,
    });
    const otherContext = ContextIdFactory.create();
    module.registerRequestByContextId(
      { user: { tenant_id: FOREIGN } },
      otherContext,
    );
    const first = await module.resolve(LmsLifecycleApprovers, context);
    const second = await module.resolve(LmsLifecycleApprovers, otherContext);
    expect(first).not.toBe(second);
    await expect(
      first.isNamedApprover(SCHOOL, 'lms_guardian_material', PERSON),
    ).resolves.toBe(true);
    await expect(
      second.isNamedApprover(SCHOOL, 'lms_guardian_material', PERSON),
    ).rejects.toMatchObject({
      response: { code: 'APPROVER_NOT_NAMED' },
    });
  });

  it('keeps every newly registered lifecycle unavailable without catalogue admission', async () => {
    const a = { tenantId: TENANT, organizationId: SCHOOL, userId: PERSON };
    const evidenceActor = {
      tenantId: TENANT,
      personId: PERSON,
      organizationIds: [SCHOOL],
    };
    const command = {
      organizationId: SCHOOL,
      intentId: '00000000-0000-4000-8000-000000000001',
      baseVersion: 0,
      preparedBy: ADMIN,
      reason: 'Independent review',
      evidenceRef: 'review-1',
    };
    const authority = await module.resolve(
      LmsLifecycleEvidenceAuthority,
      context,
    );
    await expect(authority.isOperationAdmitted()).resolves.toBe(false);
    const policy = await module.resolve(LmsAccessPolicyService, context);
    const decision = {
      intentId: command.intentId,
      baseVersion: 0,
      requestedBy: ADMIN,
      reason: command.reason,
      evidenceRef: command.evidenceRef,
      provenanceRef: 'source-1',
      effectiveFrom: new Date(),
      effectiveUntil: new Date(Date.now() + 60000),
    };
    await expect(
      policy.publish(a, {
        ...decision,
        family: 'lms_guardian_material',
        values: {
          purposes: ['learning'],
          projections: ['summary'],
          accommodationRules: [],
        },
      }),
    ).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.OPERATION_NOT_AVAILABLE' },
    });
    const guardian = await module.resolve(LmsGuardianGrantService, context);
    await expect(
      guardian.decide(a, {
        ...decision,
        state: 'approved',
        target: {
          materialId: 'material-1',
          publicationVersion: 1,
          guardianUserId: ADMIN,
          studentId: 'student-1',
          purpose: 'learning',
          projection: 'summary',
          releaseProfileVersion: 'profile-1',
        },
      }),
    ).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.OPERATION_NOT_AVAILABLE' },
    });
    const accommodation = await module.resolve(
      LmsAccommodationGrantService,
      context,
    );
    await expect(
      accommodation.decide(a, {
        ...decision,
        state: 'approved',
        target: {
          studentId: 'student-1',
          rule: 'school-rule',
          evidenceState: 'unknown',
          evidence: {},
        },
      }),
    ).rejects.toMatchObject({
      response: { code: 'LMS.ACCESS.OPERATION_NOT_AVAILABLE' },
    });
    const governance = await module.resolve(LmsGovernanceService, context);
    for (const family of [
      'lms_capability_profile',
      ...governanceFamilies,
    ] as const) {
      const gActor = {
        tenantId: TENANT,
        schoolId: SCHOOL,
        personId: PERSON,
        scope: { tenantWide: false, organizationIds: [SCHOOL] },
      };
      await expect(governance.current(gActor, family)).rejects.toMatchObject({
        response: { code: 'RELEASE_OPERATION_NOT_AVAILABLE' },
      });
      await expect(
        governance.publish(gActor, {
          family,
          intentId: command.intentId,
          baseVersion: 0,
          sourceRef: 'source-1',
          reason: command.reason,
        }),
      ).rejects.toMatchObject({
        response: { code: 'RELEASE_OPERATION_NOT_AVAILABLE' },
      });
    }
    const discussion = await module.resolve(
      LmsDiscussionPolicyLifecycleService,
      context,
    );
    await expect(
      discussion.publish(evidenceActor, {
        ...command,
        appealWindowDays: 1,
        quarantineHidesDescendants: true,
      }),
    ).rejects.toMatchObject({
      response: { code: 'LMS_EVIDENCE_OPERATION_NOT_AVAILABLE' },
    });
    const completion = await module.resolve(
      LmsCompletionEvidenceLifecycleService,
      context,
    );
    await expect(
      completion.record(evidenceActor, {
        ...command,
        courseId: 'course-1',
        moduleId: 'module-1',
        learnerId: 'student-1',
        outcomeRef: 'outcome-1',
        criterionVersion: 'criterion-1',
        sourceVersion: 'source-1',
      }),
    ).rejects.toMatchObject({
      response: { code: 'LMS_EVIDENCE_OPERATION_NOT_AVAILABLE' },
    });
    const measurement = await module.resolve(
      LmsMeasurementEvidenceLifecycleService,
      context,
    );
    await expect(
      measurement.record(evidenceActor, {
        ...command,
        profileId: 'profile-1',
        journey: 'read',
        artifactHash: 'a'.repeat(64),
        thresholdsVersion: 'v1',
      }),
    ).rejects.toMatchObject({
      response: { code: 'LMS_EVIDENCE_OPERATION_NOT_AVAILABLE' },
    });
    const media = await module.resolve(
      LmsMediaRepresentationLifecycleService,
      context,
    );
    await expect(
      media.record(evidenceActor, {
        ...command,
        profileId: 'profile-1',
        materialId: 'material-1',
        artifactHash: 'a'.repeat(64),
        measurementId: 'measurement-1',
      }),
    ).rejects.toMatchObject({
      response: { code: 'LMS_EVIDENCE_OPERATION_NOT_AVAILABLE' },
    });
    expect(w.db.$transaction).not.toHaveBeenCalled();
  });
});
