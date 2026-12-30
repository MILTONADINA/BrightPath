import type { ControlAuthority } from './release-authority-control-auth.helper';
import { authenticateOperator } from './release-authority-control-auth.helper';
import type { ReleaseAuthorityControlStore } from './release-authority-control-store.service';
import { sha256Digest } from './release-authority-canonical.helper';
import {
  BOOT_POLICY_V4_SCHEMA,
  COHORT_CHANGE_OPERATION,
} from './boot-policy-v4.helper';
import { deploymentTargetKey } from './release-authority.types';
import {
  parseCohortChange,
  cohortChangeIdempotencyKey,
} from './release-authority-control-document.helper';
const refused = (code: string) => ({ outcome: 'REFUSED' as const, code });
export async function changeCohortWithAuthority(
  authority: ControlAuthority,
  effects: Pick<ReleaseAuthorityControlStore, 'changeCohort'>,
  reference: string,
  bytes: string,
  membership: string,
  intent?: { intent_id: string; actor_ref: string },
) {
  const auth = await authenticateOperator(
    authority,
    reference,
    sha256Digest(bytes),
    (ctx) => {
      const doc = parseCohortChange(
        bytes,
        membership,
        deploymentTargetKey(ctx.target),
      );
      return doc.ok
        ? cohortChangeIdempotencyKey(
            doc.body.target_key,
            doc.body.cohort_id,
            doc.body.new_revision,
            sha256Digest(bytes),
          )
        : '';
    },
  );
  if (!auth) return refused('OPERATOR_SESSION_REQUIRED');
  if (
    intent &&
    (auth.context.policy.schema !== BOOT_POLICY_V4_SCHEMA ||
      !auth.context.policy.control_plane_operations.includes(
        COHORT_CHANGE_OPERATION,
      ))
  )
    return refused('NOT_ENABLED');
  if (
    intent &&
    (!auth.session.owner || auth.session.principal !== intent.actor_ref)
  )
    return refused('OWNER_REQUIRED');
  if (intent && intent.intent_id !== auth.session.idempotency_key)
    return refused('INTENT_NOT_ACCESSIBLE');
  return effects.changeCohort(
    bytes,
    membership,
    auth.context,
    auth.session.principal,
    auth.consume,
  );
}
