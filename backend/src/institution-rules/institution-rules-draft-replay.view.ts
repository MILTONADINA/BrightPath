/**
 * J160: a stored answer passes the same live read as the act. The answer names
 * the school and the caller (the interceptor binds the key to that caller), and
 * the grant and second factor are read again before anything stored is returned.
 */
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';
import type { InstitutionRulesCapability } from '../common/capabilities/institution-model-rules.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { ReplayView } from '../common/interceptors/idempotency.interceptor';

/** The stored response is the success envelope around the handler's answer. */
interface StoredEnvelope {
  data?: {
    organization_id?: string;
    acted_by?: string;
    replayed?: boolean;
  };
}

export const replayedWhileHeld =
  (capability: InstitutionRulesCapability): ReplayView =>
  async (prisma, tenantId, cached) => {
    const envelope = (cached ?? {}) as StoredEnvelope;
    const { organization_id, acted_by, replayed } = envelope.data ?? {};
    const held =
      !!tenantId &&
      !!organization_id &&
      !!acted_by &&
      (await holdsCapability(
        tenantId,
        organization_id,
        capability,
        acted_by,
        new Date(),
        prisma,
      ));
    if (!held)
      throw new DomainException(
        ErrorCode.INSTITUTION_RULES_CAPABILITY_REQUIRED,
        'An institution-rules capability grant is required for this operation',
        { capability },
      );
    return replayed === undefined
      ? envelope
      : { ...envelope, data: { ...envelope.data, replayed: true } };
  };
