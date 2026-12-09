import type { Prisma } from '@prisma/client';
import type { AdmissionContext } from './manifest-admission.helper';

/** Server authentication adapter, not an HTTP DTO or caller assertion. */
export interface OperatorSession {
  principal: string;
  owner: boolean;
  platform_operator: boolean;
  mfa_stepped_up: boolean;
  channel: 'BFF' | 'OPERATOR';
  csrf_verified: boolean;
  rate_limit_allowed: boolean;
  idempotency_key: string;
  evidence_digest: string;
}
export interface ControlAuthority {
  /** Must resolve a live server-owned session; unknown/expired sessions return null. */
  session(reference: string): Promise<OperatorSession | null>;
  /** Fresh verified boot/build/clock material. No default production policy. */
  context(): Promise<AdmissionContext | null>;
  /** Ruling R1: spend the step-up bound to exactly this operation, once. */
  consume(
    reference: string,
    binding: { idempotency_key: string; evidence_digest: string },
    tx?: Prisma.TransactionClient,
  ): Promise<boolean>;
}
/**
 * The single use of the operator's step-up (ADR-007 Amendment 4 ruling R1):
 * called with the operation's own transaction, or alone for an operation that
 * writes nothing (intent lookup). False refuses the operation.
 */
export type ControlConsume = (
  tx?: Prisma.TransactionClient,
) => Promise<boolean>;

/**
 * Operator authentication of `ReleaseAuthorityControlService`: a live
 * server-owned session, fresh verified context and the exact idempotency key
 * and evidence digest of this request, or null (fail closed). The key and the
 * digest the session carries are the ones the operator bound in the step-up
 * (server-side elevation row); `consume` spends that step-up once.
 */
export async function authenticateOperator(
  authority: ControlAuthority,
  reference: string,
  digest: string,
  key: string | ((ctx: AdmissionContext) => string),
): Promise<{
  session: OperatorSession;
  context: AdmissionContext;
  consume: ControlConsume;
} | null> {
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
    const binding = { idempotency_key: expectedKey, evidence_digest: digest };
    const consume: ControlConsume = async (tx) =>
      (await authority.consume(reference, binding, tx)) === true;
    return { session, context, consume };
  } catch {
    return null;
  }
}
