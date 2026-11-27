import type { ExecutionContext } from '@nestjs/common';
import {
  MultipartUploadAdmissionGuard,
  UploadAdmissionGuard,
  activeUploadProfileId,
} from './upload-admission.guard';
import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  UNSIGNED_EMPTY_RELEASE_PROFILE,
  type ActiveReleaseProfile,
} from '../active-release-profile';
import { FIRST_SCHOOL_PORTAL_V1 } from '../storage-object-lifecycle.helper';

function httpContext(contentType?: string): ExecutionContext {
  const req = { headers: contentType ? { 'content-type': contentType } : {} };
  return {
    switchToHttp: () => ({ getRequest: () => req }),
    getHandler: () => function handler() {},
    getClass: () => class Controller {},
  } as unknown as ExecutionContext;
}

const signedV1: ActiveReleaseProfile = Object.freeze({
  profileId: FIRST_SCHOOL_PORTAL_V1,
  signed: true,
  rows: [],
  admittedLevels: [],
});

function expectDenied(fn: () => unknown): void {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(DomainException);
    expect((error as DomainException).code).toBe(
      ErrorCode.OPERATION_NOT_PERMITTED,
    );
    expect((error as DomainException).getStatus()).toBe(403);
    return;
  }
  throw new Error('expected the upload to be denied');
}

describe('FR-007 upload admission (BP-UX-DRAFT-FILE-001)', () => {
  it('FR-007 denies every upload under a signed FIRST_SCHOOL_PORTAL_V1 profile', () => {
    const guard = new UploadAdmissionGuard(signedV1);
    expectDenied(() => guard.canActivate(httpContext('application/json')));
    expectDenied(() =>
      guard.canActivate(httpContext('multipart/form-data; boundary=x')),
    );
  });

  it('FR-007 denies with the unsigned empty profile and with no profile bound', () => {
    expectDenied(() =>
      new UploadAdmissionGuard(UNSIGNED_EMPTY_RELEASE_PROFILE).canActivate(
        httpContext(),
      ),
    );
    expectDenied(() =>
      new UploadAdmissionGuard(undefined).canActivate(httpContext()),
    );
  });

  it('FR-007 an unsigned profile contributes no profile id (cannot be claimed)', () => {
    expect(activeUploadProfileId({ ...signedV1, signed: false })).toBe('');
    expect(activeUploadProfileId(undefined)).toBe('');
    expect(activeUploadProfileId(signedV1)).toBe(FIRST_SCHOOL_PORTAL_V1);
  });

  it('FR-007 denies in development and test runtimes too (no environment switch)', () => {
    const saved = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';
    try {
      expectDenied(() =>
        new UploadAdmissionGuard(signedV1).canActivate(httpContext()),
      );
    } finally {
      process.env.NODE_ENV = saved;
    }
  });

  it('FR-007 the mixed-route guard refuses a multipart file but admits JSON metadata', () => {
    const guard = new MultipartUploadAdmissionGuard(signedV1);
    expectDenied(() =>
      guard.canActivate(httpContext('multipart/form-data; boundary=b')),
    );
    expectDenied(() => guard.canActivate(httpContext('  Multipart/Form-Data')));
    expect(guard.canActivate(httpContext('application/json'))).toBe(true);
    expect(guard.canActivate(httpContext())).toBe(true);
  });
});
