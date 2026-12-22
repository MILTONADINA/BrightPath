import { NotFoundException } from '@nestjs/common';
import { isReleaseRestrictedRuntime } from '../../common/guards/release-admission.guard';

/** No environment flag admits this candidate in a release-restricted runtime. */
export function assertSignupPractice(
  env: Readonly<Record<string, string | undefined>>,
): void {
  if (isReleaseRestrictedRuntime(env))
    throw new NotFoundException('RELEASE.OPERATION.DISABLED');
}
