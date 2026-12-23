import 'reflect-metadata';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../../common/guards/release-operation.guard';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import { ReleaseCatalogueAdmissionService } from '../../release-catalogue/release-catalogue-admission.service';
import { ReleaseCatalogueGateService } from '../../release-catalogue/release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../../release-catalogue/release-catalogue.tokens';
import { ReleaseDisableStateService } from '../../release-control/release-disable-state.service';
import { ReleaseEvidenceController } from './release-evidence.controller';

/** Feature 80 FR-026: the real guards against the real handler and catalogue. */
const handler = ReleaseEvidenceController.prototype.record;
const context = new ExecutionContextHost(
  [{ route: { path: '/api/v1/security/release-evidence' } }],
  ReleaseEvidenceController,
  handler,
);

/** The real guard over the real catalogue gate; nothing is admitted. */
async function operationGuard() {
  const moduleRef = await Test.createTestingModule({
    providers: [
      Reflector,
      ReleaseOperationGuard,
      ReleaseCatalogueGateService,
      {
        provide: RELEASE_CATALOGUE_ENTRIES_TOKEN,
        useValue: RELEASE_CATALOGUE_ENTRIES,
      },
      {
        provide: ReleaseCatalogueAdmissionService,
        useValue: { admittedOperationIds: async () => new Set<string>() },
      },
      {
        provide: ReleaseDisableStateService,
        useValue: {
          isDisabled: async () => false,
          isDisabledFresh: async () => false,
        },
      },
    ],
  }).compile();
  return moduleRef.get(ReleaseOperationGuard);
}

describe('AC5 the recording operation in a release-restricted runtime', () => {
  const saved = { ...process.env };
  beforeEach(() => {
    process.env.NODE_ENV = 'production';
  });
  afterEach(() => {
    process.env = { ...saved };
  });

  it('AC5 is refused by the closed catalogue, which does not list it', async () => {
    const guard = await operationGuard();
    await expect(guard.canActivate(context)).rejects.toMatchObject({
      status: 404,
      response: expect.objectContaining({
        code: 'RELEASE.OPERATION.DISABLED',
      }),
    });
  });

  it('AC5 is refused by release admission without a signed release authority', () => {
    expect(() =>
      new ReleaseAdmissionGuard(new Reflector()).canActivate(context),
    ).toThrow(
      expect.objectContaining({
        response: expect.objectContaining({
          code: 'RELEASE_AUTHORITY_UNAVAILABLE',
        }),
      }),
    );
  });

  it('AC5 carries no marker that would exempt it from either guard', () => {
    for (const target of [handler, ReleaseEvidenceController]) {
      for (const key of Reflect.getMetadataKeys(target) as string[]) {
        expect(key).not.toMatch(/release/i);
      }
    }
  });
});
