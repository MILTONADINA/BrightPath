import type { AdmissionContext } from './manifest-admission.helper';
import type {
  ControlAuthority,
  OperatorSession,
} from './release-authority-control.service';

/**
 * Operator authentication of `ReleaseAuthorityControlService`: a live
 * server-owned session, fresh verified context and the exact idempotency key
 * and evidence digest of this request, or null (fail closed).
 */
export async function authenticateOperator(
  authority: ControlAuthority,
  reference: string,
  digest: string,
  key: string | ((ctx: AdmissionContext) => string),
): Promise<{ session: OperatorSession; context: AdmissionContext } | null> {
  try {
    const session = await authority.session(reference);
    const context = await authority.context();
    if (!context) return null;
    const expectedKey = typeof key === 'string' ? key : key(context);
    if (
      !session ||
      !session.principal ||
      !session.platform_operator ||
      !session.mfa_stepped_up ||
      !session.rate_limit_allowed ||
      (session.channel !== 'BFF' && session.channel !== 'OPERATOR') ||
      (session.channel === 'BFF' && !session.csrf_verified) ||
      !expectedKey ||
      session.idempotency_key !== expectedKey ||
      session.evidence_digest !== digest
    )
      return null;
    return { session, context };
  } catch {
    return null;
  }
}
