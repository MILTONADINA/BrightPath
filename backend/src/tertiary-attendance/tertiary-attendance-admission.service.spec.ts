jest.mock('../common/capabilities/tertiary-attendance.capabilities', () => {
  const actual = jest.requireActual(
    '../common/capabilities/tertiary-attendance.capabilities',
  );
  return {
    ...actual,
    // Simulates an approved grant decision: 'lecturer' holds qr.respond only.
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
  TertiaryAttendanceAdmissionGuard,
  TertiaryAttendanceAdmissionService,
  type TertiaryAttendanceFlagSource,
} from './tertiary-attendance-admission.service';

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
  const ctx = (roles?: string[]) =>
    ({
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({ getRequest: () => ({ authorizedRoles: roles }) }),
    }) as never;

  it('lets a declared, admitted operation through', () => {
    const reflector = {
      getAllAndOverride: () => ({ operation: QR, method: 'qr' }),
    } as unknown as Reflector;
    const guard = new TertiaryAttendanceAdmissionGuard(
      reflector,
      new TertiaryAttendanceAdmissionService(enabled),
    );
    expect(guard.canActivate(ctx(['lecturer']))).toBe(true);
  });

  it('refuses an undeclared route and a caller without roles', () => {
    const none = { getAllAndOverride: () => undefined } as unknown as Reflector;
    const guard = new TertiaryAttendanceAdmissionGuard(
      none,
      new TertiaryAttendanceAdmissionService(enabled),
    );
    expect(() => guard.canActivate(ctx(['lecturer']))).toThrow(
      expect.objectContaining({ code: ErrorCode.TERTIARY_ATTENDANCE_DISABLED }),
    );
    const declared = {
      getAllAndOverride: () => ({ operation: QR, method: 'qr' }),
    } as unknown as Reflector;
    const g2 = new TertiaryAttendanceAdmissionGuard(
      declared,
      new TertiaryAttendanceAdmissionService(enabled),
    );
    expect(() => g2.canActivate(ctx(undefined))).toThrow(
      expect.objectContaining({ code: ErrorCode.TERTIARY_ATTENDANCE_DISABLED }),
    );
  });
});
