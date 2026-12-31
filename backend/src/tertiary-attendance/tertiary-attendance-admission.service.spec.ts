jest.mock('../common/capabilities/tertiary-attendance.capabilities', () => {
  const actual = jest.requireActual(
    '../common/capabilities/tertiary-attendance.capabilities',
  );
  return {
    ...actual,
    // Simulates a held set: 'lecturer' stands for holding qr.respond only.
    holdsTertiaryAttendanceCapability: (
      roles: readonly string[],
      cap: string,
    ) => cap === 'tertiary.attendance.qr.respond' && roles.includes('lecturer'),
  };
});

import { Reflector } from '@nestjs/core';
import { ErrorCode } from '../common/errors/error-codes';
import {
  DenyAllTertiaryAttendanceFlagSource,
  TertiaryAttendanceAdmissionService,
  type TertiaryAttendanceFlagSource,
} from './tertiary-attendance-admission.service';
import { TertiaryAttendanceAdmissionGuard } from './tertiary-attendance-admission.guard';
import { TertiaryAttendanceAdmissionGuard } from './tertiary-attendance-admission.guard';

const enabled: TertiaryAttendanceFlagSource = {
  flags: () => ({
    courseAttendance: true,
    biometric: false,
    examEligibilityBar: false,
    warnings: false,
    guardianDisclosure: false,
  }),
  methodApprovals: () => ({ qr: true, nfc: false, biometric: false }),
};
const QR = 'tertiary.attendance.qr.respond';

describe('TertiaryAttendanceAdmissionService', () => {
  it('the deny-all source approves no capture method', () => {
    expect(new DenyAllTertiaryAttendanceFlagSource().methodApprovals()).toEqual(
      { qr: false, nfc: false, biometric: false },
    );
  });

  it('admits an approved method only for a granted role', () => {
    const svc = new TertiaryAttendanceAdmissionService(enabled);
    expect(() =>
      svc.assertAdmitted(QR, { method: 'qr', roles: ['lecturer'] }),
    ).not.toThrow();
    expect(() =>
      svc.assertAdmitted(QR, { method: 'qr', roles: ['student'] }),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.TERTIARY_ATTENDANCE_DISABLED }),
    );
  });

  it('denies an unapproved method before the capability check', () => {
    const svc = new TertiaryAttendanceAdmissionService(enabled);
    expect(() =>
      svc.assertAdmitted(QR, { method: 'nfc', roles: ['lecturer'] }),
    ).toThrow(
      expect.objectContaining({
        code: ErrorCode.TERTIARY_ATTENDANCE_METHOD_NOT_APPROVED,
      }),
    );
  });

  it('denies everything under the deny-all source', () => {
    const svc = new TertiaryAttendanceAdmissionService(
      new DenyAllTertiaryAttendanceFlagSource(),
    );
    expect(() =>
      svc.assertAdmitted(QR, { method: 'qr', roles: ['lecturer'] }),
    ).toThrow(
      expect.objectContaining({ code: ErrorCode.TERTIARY_ATTENDANCE_DISABLED }),
    );
  });
});

describe('TertiaryAttendanceAdmissionGuard', () => {
  const ctx = () =>
    ({
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({
        getRequest: () => ({ user: { sub: 'learner', tenant_id: 'tenant' } }),
      }),
    }) as never;
  const guardFor = (meta: object | undefined, records: object[]) =>
    new TertiaryAttendanceAdmissionGuard(
      { getAllAndOverride: () => meta } as unknown as Reflector,
      new TertiaryAttendanceAdmissionService(enabled),
      { students: { findMany: () => Promise.resolve(records) } } as never,
    );
  const declared = { operation: QR, method: 'qr' };
  const disabled = { code: ErrorCode.TERTIARY_ATTENDANCE_DISABLED };

  it('lets a declared, admitted operation through', async () => {
    const guard = guardFor(declared, [{ organization_id: 'school' }]);
    await expect(guard.canActivate(ctx())).resolves.toBe(true);
  });

  it('refuses an undeclared route and a caller who holds nothing', async () => {
    const own = [{ organization_id: 'school' }];
    await expect(
      guardFor(undefined, own).canActivate(ctx()),
    ).rejects.toMatchObject(disabled);
    await expect(
      guardFor(declared, []).canActivate(ctx()),
    ).rejects.toMatchObject(disabled);
  });
});
