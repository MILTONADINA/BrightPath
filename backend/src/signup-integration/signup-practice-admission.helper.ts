import { NotFoundException } from '@nestjs/common';
import { isReleaseRestrictedRuntime } from '../common/guards/release-admission.guard';
import { releaseControlRuntimeRefusal } from '../release-authority/release-control-runtime-admission.helper';
import { practiceStackMarked } from '../release-authority/practice-release-stack.helper';
import type { ReleaseAuthorityBootSource } from '../release-authority/release-authority-gate.helper';

type Env = Readonly<Record<string, string | undefined>>;
/** Match release-authority-control.providers.ts:69-77; a flag is never practice authority. */
export class SignupPracticeAdmission {
  constructor(
    private readonly boot: ReleaseAuthorityBootSource,
    private readonly environment: () => Env,
  ) {}
  assertPractice(): void {
    const env = this.environment();
    if (
      env.SELF_SIGNUP_ENABLED !== 'true' ||
      isReleaseRestrictedRuntime(env) ||
      !practiceStackMarked(env) ||
      releaseControlRuntimeRefusal(this.boot, env, false) !== null
    ) {
      throw new NotFoundException('RELEASE.OPERATION.DISABLED');
    }
  }
}
