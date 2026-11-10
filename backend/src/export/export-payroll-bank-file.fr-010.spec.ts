import { HttpException } from '@nestjs/common';
import { GUARDS_METADATA } from '@nestjs/common/constants';
import { ExportPayrollBankFileController } from './export-payroll-bank-file.controller';
import { ReleaseOperationDisabledGuard } from '../common/guards/release-operation-disabled.guard';

/**
 * FR-010 / OWNER-EXPORT-001 Option A: payroll and bank files are absent from
 * FIRST_SCHOOL_PORTAL_V1. The disabled route refuses with the registered
 * RELEASE.OPERATION.DISABLED before auth, the DTO or any payroll read, so export
 * success can never mark a payee paid.
 */
describe('FR-010 payroll and bank files are a disabled route in V1', () => {
  it('runs ReleaseOperationDisabledGuard first on the bank-file route', () => {
    const guards: unknown[] = Reflect.getMetadata(
      GUARDS_METADATA,
      ExportPayrollBankFileController,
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
