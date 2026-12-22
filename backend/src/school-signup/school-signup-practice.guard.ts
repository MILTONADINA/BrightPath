import { ServiceUnavailableException } from '@nestjs/common';
import type { SignupAdmissionPort } from './school-signup.ports';

/** Trusted runtime wiring only. No request field or release profile enables this candidate. */
export class SchoolSignupPracticeGuard implements SignupAdmissionPort {
  constructor(
    private readonly runtime: () => { kind: string; candidateEnabled: boolean },
  ) {}

  assertPractice(): void {
    const runtime = this.runtime();
    if (runtime.kind !== 'PRACTICE' || runtime.candidateEnabled !== true) {
      throw new ServiceUnavailableException('SCHOOL_SIGNUP_NOT_ADMITTED');
    }
  }
}
