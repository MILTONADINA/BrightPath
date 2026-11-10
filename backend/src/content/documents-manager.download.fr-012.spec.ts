import { HttpException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ReleaseOperationDisabledGuard } from '../common/guards/release-operation-disabled.guard';
import { DocumentsManagerController } from './documents-manager.controller';

/**
 * FR-012 / US-52.3 (BPB-API-COHORT-EXPORT, BP-EXPORT-DOWNLOAD-001): the private
 * document download (`GET documents/:id/download`, a signed storage URL) is a
 * file operation. OWNER-FILE-001 is undecided and OWNER-EXPORT-FILE-SUCCESSORS
 * (DECIDED) puts no downloads in release 1, so the route refuses with
 * RELEASE.OPERATION.DISABLED before any signed URL is minted. The guard runs
 * after the class-level authentication and role guards, and before the handler,
 * so no document read or URL mint happens.
 */
describe('FR-012 document download route is disabled in V1', () => {
  it('FR-012 runs ReleaseOperationDisabledGuard on the download handler', () => {
    const guards: unknown[] = Reflect.getMetadata(
      GUARDS_METADATA,
      DocumentsManagerController.prototype.download,
    );
    expect(guards).toEqual([ReleaseOperationDisabledGuard]);
  });

  it('FR-012 refuses with RELEASE.OPERATION.DISABLED and status 404', () => {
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
