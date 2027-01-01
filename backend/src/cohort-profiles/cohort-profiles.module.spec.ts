import 'reflect-metadata';
import { CohortProfilesModule } from './cohort-profiles.module';
import { COHORT_PROFILE_STEP_UP } from './cohort-profiles-capability.port';
import { OperatorDraftsService } from './operator-drafts.service';
import { SessionElevationTenancyLifecycleStepUp } from '../tenancy-lifecycle/session-elevation-step-up.adapter';
import {
  COHORT_PROFILE_LIFECYCLE_AUTHORITY,
  type CohortProfileLifecycleAuthorityPort,
} from './cohort-profile-lifecycle.port';
import { Test } from '@nestjs/testing';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import { CohortMembershipsController } from './cohort-memberships.controller';
import { RosterCohortProfileLifecycleAuthority } from './cohort-membership-roster.authority';
import { OperatorChoicesController } from './operator-choices.controller';
import { ProfileCellsController } from './profile-cells.controller';
import { RELEASE_PROVENANCE_VERIFIER } from './release-provenance.port';
import { AncestryReleaseProvenance } from './release-ancestry.helper';
import { RELEASE_OPERATION_ADMITTER } from '../common/decorators/release-operation.decorator';
import { ReleaseOperationAdmissionGuard } from '../common/guards/release-operation-admission.guard';
import {
  RELEASE_TRUST_REGISTRY,
  PINNED_RELEASE_TRUST_REGISTRY,
} from '../common/release-trust-registry';

type Provider = {
  provide?: unknown;
  useClass?: unknown;
  useValue?: unknown;
  useExisting?: unknown;
  useFactory?: () => unknown;
};

describe('CohortProfilesModule', () => {
  const providers = Reflect.getMetadata(
    'providers',
    CohortProfilesModule,
  ) as Provider[];
  const byToken = (t: unknown) => providers.find((p) => p?.provide === t);

  it('builds the provenance verifier with unavailable ancestry facts (admission stays refused)', () => {
    const p = byToken(RELEASE_PROVENANCE_VERIFIER);
    const verifier = p?.useFactory?.();
    expect(verifier).toBeInstanceOf(AncestryReleaseProvenance);
  });

  it('pins the empty trust registry and aliases the operation admitter to the guard', () => {
    expect(byToken(RELEASE_TRUST_REGISTRY)?.useValue).toBe(
      PINNED_RELEASE_TRUST_REGISTRY,
    );
    expect(byToken(RELEASE_OPERATION_ADMITTER)?.useExisting).toBe(
      ReleaseOperationAdmissionGuard,
    );
  });

  // Without these two bindings every operator write silently refuses.
  it('binds the drafter store and the platform step-up of the acting session', () => {
    expect(providers).toContain(OperatorDraftsService);
    expect(byToken(COHORT_PROFILE_STEP_UP)?.useClass).toBe(
      SessionElevationTenancyLifecycleStepUp,
    );
  });

  it('wave d: compiles with its real providers and resolves the lifecycle controllers', async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [PrismaModule, CohortProfilesModule],
    })
      .overrideProvider(PrismaService)
      .useValue({})
      .compile();
    expect(moduleRef.get(ProfileCellsController)).toBeInstanceOf(
      ProfileCellsController,
    );
    expect(moduleRef.get(CohortMembershipsController)).toBeInstanceOf(
      CohortMembershipsController,
    );
    expect(moduleRef.get(OperatorChoicesController)).toBeInstanceOf(
      OperatorChoicesController,
    );
    await expect(
      moduleRef
        .get<CohortProfileLifecycleAuthorityPort>(
          COHORT_PROFILE_LIFECYCLE_AUTHORITY,
        )
        .isNamedApprover('platform', 'release.profile_cells', 'person'),
    ).resolves.toBe(false);
    await moduleRef.close();
  });

  it('binds the lifecycle authority to the operator roster (FR-011)', () => {
    expect(byToken(COHORT_PROFILE_LIFECYCLE_AUTHORITY)).toMatchObject({
      useExisting: RosterCohortProfileLifecycleAuthority,
    });
  });

  it('exports the admission seams and registers eight controllers', () => {
    const exports = Reflect.getMetadata(
      'exports',
      CohortProfilesModule,
    ) as unknown[];
    expect(exports).toContain(RELEASE_OPERATION_ADMITTER);
    expect(exports).toContain(ReleaseOperationAdmissionGuard);
    expect(
      Reflect.getMetadata('controllers', CohortProfilesModule),
    ).toHaveLength(8);
  });
});
