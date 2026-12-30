import { GUARDS_METADATA } from '@nestjs/common/constants';
import { IS_PUBLIC_KEY } from '../auth/public.decorator';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { RecruitmentPublicController } from './recruitment-public.controller';
import { RecruitmentPublicIntakeDisabledGuard } from './recruitment-public-intake-disabled.guard';

// Spec: features/feature-32-recruitment.md, "Decisions applied 2026-10-09":
// O-32-1 (no applicant surface in release 1), OWNER-IDENTITY-001-EXTERNAL-
// CREDENTIALS (no applicant capability token is issued) and O-53-4 (a
// compiled-but-unadmitted operation answers 404 RELEASE.OPERATION.DISABLED
// before any domain read).

function refusalOf(run: () => unknown): DomainException {
  try {
    run();
  } catch (error) {
    if (error instanceof DomainException) return error;
    throw error;
  }
  throw new Error('expected a refusal');
}

describe('US-32.2 public applicant intake is disabled in release 1', () => {
  it('US-32.2 the guard answers the registered disabled-operation refusal', () => {
    const refusal = refusalOf(() =>
      new RecruitmentPublicIntakeDisabledGuard().canActivate(),
    );

    expect(refusal.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    expect(refusal.getStatus()).toBe(404);
    expect(refusal.getResponse()).toMatchObject({
      code: 'RELEASE.OPERATION.DISABLED',
      details: null,
    });
  });

  it('US-32.2 the public controller is guarded by the disabled-operation guard', () => {
    const guards = Reflect.getMetadata(
      GUARDS_METADATA,
      RecruitmentPublicController,
    ) as unknown[];

    expect(guards).toEqual([RecruitmentPublicIntakeDisabledGuard]);
    expect(
      Reflect.getMetadata(IS_PUBLIC_KEY, RecruitmentPublicController),
    ).toBe(true);
  });

  it('US-32.2 the handler itself refuses without any dependency to read from', () => {
    const controller = new RecruitmentPublicController();

    const refusal = refusalOf(() => controller.list({}));

    expect(refusal.code).toBe(ErrorCode.RELEASE_OPERATION_DISABLED);
    // The controller has no constructor dependencies: there is no Prisma client to read.
    expect(RecruitmentPublicController.length).toBe(0);
  });
});
