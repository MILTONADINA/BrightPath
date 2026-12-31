import 'reflect-metadata';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import { releaseRuntimeRefusal } from '../../communication/audiences/comm-route.spec-helper';
import { ReleaseEvidenceController } from './release-evidence.controller';

/** Feature 80 FR-026: the real guards and gates, real handler and catalogue. */
const handler = ReleaseEvidenceController.prototype.record;
const context = new ExecutionContextHost(
  [{ route: { path: '/api/v1/security/release-evidence' } }],
  ReleaseEvidenceController,
  handler,
);

describe('AC5 the recording operation in a release-restricted runtime', () => {
  const saved = { ...process.env };
  beforeEach(() => {
    process.env.NODE_ENV = 'production';
  });
  afterEach(() => {
    process.env = { ...saved };
  });

  it('AC5 is catalogued and refused while no manifest admits it', async () => {
    await expect(
      releaseRuntimeRefusal(ReleaseEvidenceController, handler),
    ).resolves.toMatchObject({
      binding: 'POST /api/v1/security/release-evidence',
      verdict: {
        allow: false,
        code: 'RELEASE.OPERATION.DISABLED',
        reason: 'NOT_ADMITTED',
      },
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
