import 'reflect-metadata';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { Test } from '@nestjs/testing';
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import { ReleaseCatalogueAdmissionService } from '../../release-catalogue/release-catalogue-admission.service';
import { ReleaseCatalogueGateService } from '../../release-catalogue/release-catalogue-gate.service';
import { RELEASE_CATALOGUE_ENTRIES_TOKEN } from '../../release-catalogue/release-catalogue.tokens';
import { releaseRuntimeRefusal } from '../../communication/audiences/comm-route.spec-helper';
import { ReleaseEvidenceController } from './release-evidence.controller';

/** Feature 80 FR-026: the real guard and gate, real handler and catalogue. */
const handler = ReleaseEvidenceController.prototype.record;
const context = new ExecutionContextHost(
  [{ route: { path: '/api/v1/security/release-evidence' } }],
  ReleaseEvidenceController,
  handler,
);

/** The real catalogue gate over the real catalogue; nothing is admitted. */
async function catalogueGate() {
  const moduleRef = await Test.createTestingModule({
    providers: [
      ReleaseCatalogueGateService,
      {
        provide: RELEASE_CATALOGUE_ENTRIES_TOKEN,
        useValue: RELEASE_CATALOGUE_ENTRIES,
      },
      {
        provide: ReleaseCatalogueAdmissionService,
        useValue: { admittedOperationIds: async () => new Set<string>() },
      },
    ],
  }).compile();
  return moduleRef.get(ReleaseCatalogueGateService);
}

describe('AC5 the recording operation in a release-restricted runtime', () => {
  const saved = { ...process.env };
  beforeEach(() => {
    process.env.NODE_ENV = 'production';
  });
  afterEach(() => {
    process.env = { ...saved };
  });

  it('AC5 is catalogued and refused while no manifest admits it', async () => {
    const gate = await catalogueGate();
    await expect(gate.evaluate(context)).resolves.toMatchObject({
      binding: 'POST /api/v1/security/release-evidence',
      verdict: {
        allow: false,
        code: 'RELEASE.OPERATION.DISABLED',
        reason: 'NOT_ADMITTED',
      },
    });
  });

  it('AC5 passes both global guards only once a signed manifest lists it', async () => {
    await expect(
      releaseRuntimeRefusal(ReleaseEvidenceController, handler),
    ).resolves.toMatchObject({
      binding: 'POST /api/v1/security/release-evidence',
      verdict: { allow: false, reason: 'NOT_ADMITTED' },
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
