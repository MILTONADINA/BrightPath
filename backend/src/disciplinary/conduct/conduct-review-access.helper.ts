import type { Request } from 'express';
import { requireRequestSnapshot } from '../../auth/request-authorization-snapshot.helper';
import { loadSessionAssurance } from '../../auth/mfa-session-proof.helper';
import {
  databaseNow,
  lockApproverSchool,
} from '../../approver-grants/approver-grants-clock.helper';
import { ErrorCode } from '../../common/errors/error-codes';
import { StepUpRefusal } from '../../common/errors/step-up-refusal.exception';
import {
  authorityDenied,
  type ConductAuthorityTx,
} from './conduct-authority-ceremony.helper';

export async function reviewActor(
  tx: ConductAuthorityTx,
  req: Pick<Request, 'user'>,
  school: string,
) {
  const user = req.user;
  const snapshot = requireRequestSnapshot(req);
  if (
    !user?.tenant_id ||
    ('actorSub' in user && user.actorSub) ||
    ('impersonationSessionId' in user && user.impersonationSessionId) ||
    snapshot.subjectId !== user.sub ||
    snapshot.principalTenantId !== user.tenant_id ||
    !snapshot.leafSchoolId ||
    snapshot.leafSchoolId !== school
  )
    authorityDenied();
  const sessionId =
    'sessionId' in user && typeof user.sessionId === 'string'
      ? user.sessionId
      : null;
  await lockApproverSchool(tx, user.tenant_id, school);
  const now = await databaseNow(tx);
  if (!now) authorityDenied();
  if (!(await loadSessionAssurance(tx, user.sub, sessionId)).elevation)
    throw new StepUpRefusal(
      ErrorCode.SECURITY_STEP_UP_REQUIRED,
      'Verify your second factor to continue.',
    );
  return {
    actor: {
      tenantId: user.tenant_id,
      principalId: user.sub,
      impersonated: false,
      mfaVerified: true,
    },
    scope: { tenant_id: user.tenant_id, organization_id: school },
    now,
  };
}
