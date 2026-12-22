import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { Request, Response } from 'express';
import { BFF_PRIVATE_HEADERS } from '../auth/bff-http-policy.helper';
import type { SignupPersonBffRuntime } from './signup-person-bff.runtime';

function live(
  runtime: SignupPersonBffRuntime | null,
  res: Response,
): SignupPersonBffRuntime {
  res.set(BFF_PRIVATE_HEADERS);
  if (!runtime) throw new NotFoundException('RELEASE.OPERATION.DISABLED');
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
