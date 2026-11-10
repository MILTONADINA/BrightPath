import { HttpException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ReleaseOperationDisabledGuard } from '../common/guards/release-operation-disabled.guard';
import { DocumentsUploadController } from './documents-upload.controller';

/**
 * FR-018 (BPB-API-COHORT-EXPORT, BP-EXPORT-RETRIEVE-001): in FIRST_SCHOOL_PORTAL_V1
 * private file operations are disabled (OWNER-FILE-001 is undecided and its
 * "until decided" rule keeps uploads off), so no upload can reach USABLE and no
 * upload can confer issuer authority. Both upload routes (`POST documents/upload-file`
 * and `POST documents`) refuse with RELEASE.OPERATION.DISABLED before
 * authentication, roles or any storage write. Retrieval rechecks of purpose,
 * recipient and exact artifact are proven by export-retrieval.fr-015.spec.ts.
 */
describe('FR-018 private upload routes are disabled in V1', () => {
  it('FR-018 runs ReleaseOperationDisabledGuard first on every upload route', () => {
    const guards: unknown[] = Reflect.getMetadata(
      GUARDS_METADATA,
      DocumentsUploadController,
    );
    expect(guards[0]).toBe(ReleaseOperationDisabledGuard);
  });

  it('FR-018 refuses with RELEASE.OPERATION.DISABLED and status 404', () => {
    let caught: unknown;
    try {
      new ReleaseOperationDisabledGuard().canActivate();
    } catch (error) {
      caught = error;
    }

    expect(caught).toBeInstanceOf(HttpException);
    expect((caught as HttpException).getStatus()).toBe(404);
    expect((caught as HttpException).getResponse()).toMatchObject({
      code: 'RELEASE.OPERATION.DISABLED',
    });
  });
});
