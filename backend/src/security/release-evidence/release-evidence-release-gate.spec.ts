import 'reflect-metadata';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import { ReleaseOperationGuard } from '../../common/guards/release-operation.guard';
import { RELEASE_CATALOGUE_ENTRIES } from '../../release-catalogue/release-catalogue.entries';
import { ReleaseCatalogueGateService } from '../../release-catalogue/release-catalogue-gate.service';
import { ReleaseEvidenceController } from './release-evidence.controller';

/** Feature 80 FR-026: the real guards against the real handler and catalogue. */
const handler = ReleaseEvidenceController.prototype.record;
const context = {
  getHandler: () => handler,
  getClass: () => ReleaseEvidenceController,
  getType: () => 'http',
  switchToHttp: () => ({
    getRequest: () => ({
      route: { path: '/api/v1/security/release-evidence' },
    }),
  }),
} as unknown as ExecutionContext;

const operationGuard = () =>
  new ReleaseOperationGuard(
    new Reflector(),
    {
      isDisabled: async () => false,
      isDisabledFresh: async () => false,
    } as never,
    new ReleaseCatalogueGateService(RELEASE_CATALOGUE_ENTRIES, {
      admittedOperationIds: async () => new Set<string>(),
    } as never),
  );

describe('AC5 the recording operation in a release-restricted runtime', () => {
  const saved = { ...process.env };
  beforeEach(() => {
    process.env.NODE_ENV = 'production';
  });
  afterEach(() => {
    process.env = { ...saved };
  });

  it('AC5 is refused by the closed catalogue, which does not list it', async () => {
    await expect(operationGuard().canActivate(context)).rejects.toMatchObject({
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
