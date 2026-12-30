import {
  ForbiddenException,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { BFF_PRIVATE_HEADERS } from '../auth/bff-http-policy.helper';
import type { SignupPersonBffRuntime } from './signup-person-bff.runtime';
import type {
  SignupBffSchoolDto,
  SignupBffSchoolOpenedDto,
} from './signup-person-bff.dto';

function live(
  runtime: SignupPersonBffRuntime | null,
  res: Response,
): SignupPersonBffRuntime {
  res.set(BFF_PRIVATE_HEADERS);
  if (!runtime)
    throw new NotFoundException({
      code: 'RELEASE.OPERATION.DISABLED',
      message: 'RELEASE.OPERATION.DISABLED',
    });
  runtime.admission.assertPractice();
  return runtime;
}
export function signupRequest(
  value: SignupPersonBffRuntime | null,
  req: Request,
  res: Response,
) {
  const runtime = live(value, res);
  const handle = runtime.bff.policy.sessionHandle(req);
  if (
    !handle ||
    req.headers.authorization !== undefined ||
    (req.method !== 'GET' && !req.is('application/json'))
  ) {
    throw new ForbiddenException('SIGNUP_REQUEST_REFUSED');
  }
  runtime.bff.policy.assertRequest(req, handle);
  return { runtime, handle };
}
/** P8-64: each new sign-up expires at most 20 abandoned ones. Non-destructive;
 * a failure is logged and never blocks the new sign-up. */
async function expireAbandonedSignups(runtime: SignupPersonBffRuntime) {
  try {
    await runtime.safeguards?.reaper.reap({ limit: 20, dryRun: false });
  } catch (error) {
    new Logger('SignupReaper').warn(
      `Abandoned sign-up expiry failed: ${error instanceof Error ? error.name : 'unknown'}`,
    );
  }
}
export async function bootstrapSignup(
  value: SignupPersonBffRuntime | null,
  req: Request,
  res: Response,
) {
  const runtime = live(value, res);
  const policy = runtime.bff.policy;
  if (
    req.headers.authorization !== undefined ||
    policy.sessionHandle(req) !== null ||
    !req.is('application/json')
  ) {
    throw new ForbiddenException('SIGNUP_REQUEST_REFUSED');
  }
  policy.assertAnonymousUnsafe(req);
  await expireAbandonedSignups(runtime);
  const { handle, session } = await runtime.service.sessions.create();
  res.setHeader(
    'Set-Cookie',
    policy.sessionCookie(handle, session.expires_at, new Date()),
  );
  res.setHeader('X-BP-CSRF', policy.csrfToken(handle));
  return { stage: 'register' as const };
}
export async function resumeSignup(
  value: SignupPersonBffRuntime | null,
  req: Request,
  res: Response,
) {
  const { runtime, handle } = signupRequest(value, req, res);
  const progress = await runtime.service.resume(handle);
  res.setHeader('X-BP-CSRF', runtime.bff.policy.csrfToken(handle));
  return progress;
}
export async function openSignupSchool(
  value: SignupPersonBffRuntime | null,
  req: Request,
  res: Response,
  dto: SignupBffSchoolDto,
  intent: string,
): Promise<SignupBffSchoolOpenedDto> {
  const { runtime, handle } = signupRequest(value, req, res);
  // No bound offer authority: refuse before the password reaches the provider.
  if (!runtime.openSchool) {
    throw new ServiceUnavailableException({
      code: 'SCHOOL_TRIAL_OFFER_UNAVAILABLE',
      message: 'SCHOOL_TRIAL_OFFER_UNAVAILABLE',
    });
  }
  const { password, ...school } = dto;
  const opened = await runtime.openSchool.open(handle, password, intent, {
    ...school,
  });
  const policy = runtime.bff.policy;
  res.setHeader(
    'Set-Cookie',
    policy.sessionCookie(opened.handle, opened.absoluteExpiresAt, new Date()),
  );
  res.setHeader('X-BP-CSRF', policy.csrfToken(opened.handle));
  return {
    stage: 'open',
    trialEndsAt: opened.result.trialEndsAt,
  };
}
