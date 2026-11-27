/**
 * Feature 83 FR-007 / FR-008 / US-83.5: withdraw one scoped consent grant.
 * Withdrawal is as available as grant: the grantor, the user subject or a
 * currently related representative may withdraw. Version compare-and-set,
 * replay by withdraw intent, audit in the same transaction.
 */
import { Prisma } from '@prisma/client';
import {
  PrivacyActor,
  auditPrivacy,
} from '../privacy-rights/privacy-rights-scope.helper';
import { consentGrantNotFound, mayWithdraw } from './consent-authority.helper';
import {
  CONSENT_GRANT_SELECT,
  grantScopeWhere,
} from './consent-scope-check.helper';
import {
  grantAlreadyWithdrawn,
  grantView,
  lockGrantKey,
  staleGrantVersion,
} from './consent-scope-grant.helper';
import type { ConsentScopeWithdrawDto } from './dto/consent-scope.dto';

export async function withdrawScopedGrant(
  tx: Prisma.TransactionClient,
  actor: PrivacyActor,
  grantId: string,
  dto: ConsentScopeWithdrawDto,
) {
  const where = { id: grantId, ...grantScopeWhere(actor) };
  const row = await tx.consent_scope_grants.findFirst({
    where,
    select: { ...CONSENT_GRANT_SELECT, withdraw_intent_id: true },
  });
  if (!row || !(await mayWithdraw(tx, actor, row))) {
    throw consentGrantNotFound();
  }
  const { withdraw_intent_id: priorIntent, ...current } = row;
  if (current.withdrawn_at) {
    if (priorIntent === dto.intent_id) return grantView(current);
    throw grantAlreadyWithdrawn();
  }
  if (current.version !== dto.expected_version) throw staleGrantVersion();
  await lockGrantKey(
    tx,
    actor.tenantId,
    current.subject_kind,
    current.subject_ref,
    current.purpose,
    current.audience,
  );
  const updated = await tx.consent_scope_grants.updateMany({
    where: { ...where, version: dto.expected_version, withdrawn_at: null },
    data: {
      withdrawn_at: new Date(),
      withdrawn_by: actor.userId,
      withdraw_intent_id: dto.intent_id,
      version: { increment: 1 },
    },
  });
  if (updated.count !== 1) throw staleGrantVersion();
  await auditPrivacy(
    tx,
    actor,
    'consent.withdrawn',
    'consent_grant',
    current.id,
    {
      purpose: current.purpose,
      audience: current.audience,
      notice_version: current.notice_version,
    },
  );
  const fresh = await tx.consent_scope_grants.findFirstOrThrow({
    where,
    select: CONSENT_GRANT_SELECT,
  });
  return grantView(fresh);
}
