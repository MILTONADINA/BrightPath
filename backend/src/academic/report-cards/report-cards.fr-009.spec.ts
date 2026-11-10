import { HttpException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ReportCardsController } from './report-cards.controller';
import { ReleaseOperationDisabledGuard } from '../../common/guards/release-operation-disabled.guard';

/**
 * FR-009 / BP-REPORT-CARD-ISSUE-001 disabled in FIRST_SCHOOL_PORTAL_V1: report
 * card generation refuses with the registered RELEASE.OPERATION.DISABLED before
 * authentication, roles or any assessment read. No state machine is shipped.
 */
describe('FR-009 report-card generation is a disabled route in V1', () => {
  it('runs ReleaseOperationDisabledGuard first on every report-card route', () => {
    const guards: unknown[] = Reflect.getMetadata(
      GUARDS_METADATA,
      ReportCardsController,
    );
    expect(guards[0]).toBe(ReleaseOperationDisabledGuard);
  });

  it('refuses with RELEASE.OPERATION.DISABLED and status 404', () => {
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
