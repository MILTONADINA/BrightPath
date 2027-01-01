import { ForbiddenException } from '@nestjs/common';
import type { Request } from 'express';
import { loadSessionAssurance } from '../auth/mfa-session-proof.helper';
import { lockSchoolGrants } from '../auth/role-grants/role-grant-rules.helper';
import { schoolCapabilityGrants } from '../auth/role-grants/school-capability-grants.helper';
import { resolveCeremonyContext } from '../auth/web-ceremonies/ceremony-context.helper';
import type { PurposeElevationRuntime } from '../auth/web-credentials/purpose-elevation.helper';
import { ErrorCode } from '../common/errors/error-codes';
import { StepUpRefusal } from '../common/errors/step-up-refusal.exception';
import type { PrismaService } from '../prisma/prisma.service';
import type { Scope, Tx } from './options-read.helper';

/**
 * J081-AC8: authority inside the write. Every write takes the school grant lock
 * first and, for a staff write, reads the stored grant and this session's
 * SCHOOL_DUTY second factor again in the writing transaction: what the guards
 * proved before the wait does not count. A learner's own proposal takes the
 * same lock, so two of them cannot both pass the renewal check.
 */
export async function recheck(
  tx: Tx,
  s: Scope,
  request: object,
  runtime: PurposeElevationRuntime | null,
) {
  await lockSchoolGrants(tx, s.tenant, s.school);
  if (s.own) return;
  const grants = await schoolCapabilityGrants(tx, {
    tenantId: s.tenant,
    principalId: s.actor,
    capabilities: [s.capability],
  });
  if (!grants.some((g) => g.organizationId === s.school))
    throw new ForbiddenException();
  if (!(await dutyProven(tx, s.actor, request as Request, runtime)))
    throw new StepUpRefusal(
      ErrorCode.SECURITY_STEP_UP_REQUIRED,
      'Verify your second factor for this school duty.',
    );
}

export async function dutyProven(
  tx: Tx | PrismaService,
  actor: string,
  request: Request,
  runtime: PurposeElevationRuntime | null,
) {
  if (!runtime) return false;
  let context;
  try {
    context = await resolveCeremonyContext(runtime.context, request);
  } catch {
    return false;
  }
  if (!(await runtime.purposeElevation.isElevated(context, 'SCHOOL_DUTY', tx)))
    return false;
  const session = (request.user as { sessionId?: string | null } | undefined)
    ?.sessionId;
  return !!(await loadSessionAssurance(tx, actor, session ?? null)).elevation;
}
