import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  AUTHORITY_SCHEMA,
  type AuthorityActor,
  INSTITUTION_AUTHORITY_OPERATIONS as OPS,
  assertLeafAuthority,
  auditAuthority,
  authorityError,
} from '../common/capabilities/institution-model-authority.capabilities';
import { InstitutionModelSandboxAdapter } from '../institution-model/institution-model-sandbox-adapter';
import {
  compositionDigest,
  recheckRecipient,
} from './organization-communication-audience.helper';
import {
  compositionDispatchSummary,
  loadComposition,
} from './organization-communication-compositions.helper';
import { InstitutionModelDispatchDto } from './dto/organization-authority.dto';

/**
 * FR-011 dispatch: the dispatcher and the author are rechecked, the digest is
 * verified, then each eligible snapshot is claimed and rechecked one by one.
 */
export async function dispatchComposition(
  prisma: PrismaService,
  sandbox: InstitutionModelSandboxAdapter,
  actor: AuthorityActor,
  id: string,
  dto: InstitutionModelDispatchDto,
) {
  const leaf = dto.organization_id;
  const scope = { tenantId: actor.tenantId, organizationId: leaf };
  const where = {
    tenant_id: actor.tenantId,
    organization_id: leaf,
    composition_id: id,
  };
  return requireAppliedSchema(...AUTHORITY_SCHEMA, async () => {
    await assertLeafAuthority(prisma, actor, leaf, OPS.COMMUNICATION_DISPATCH);
    const composition = await loadComposition(prisma, actor, leaf, id);
    // The author's authority is rechecked too: a revoked author's content is not sent.
    await assertLeafAuthority(
      prisma,
      { tenantId: actor.tenantId, userId: composition.author_id },
      leaf,
      OPS.COMMUNICATION_COMPOSE,
    );
    if (compositionDigest(composition) !== composition.content_digest) {
      throw authorityError(
        'COMPOSITION_ALTERED',
        'Composed content no longer matches its digest',
      );
    }
    const replay = await prisma.communication_audience_snapshots.count({
      where: { ...where, dispatch_intent_id: dto.intent_id },
    });
    if (replay === 0) {
      const pending = await prisma.communication_audience_snapshots.findMany({
        where: { ...where, status: 'eligible' },
        select: {
          id: true,
          consent_id: true,
          subject_id: true,
          recipient_id: true,
        },
        orderBy: { id: 'asc' },
        take: dto.limit ?? 25,
      });
      for (const snapshot of pending) {
        await dispatchOneRecipient(
          prisma,
          sandbox,
          actor,
          composition,
          snapshot,
          dto.intent_id,
          scope,
        );
      }
    }
    return compositionDispatchSummary(prisma, actor, leaf, id, dto.intent_id);
  });
}

export async function dispatchOneRecipient(
  prisma: PrismaService,
  sandbox: InstitutionModelSandboxAdapter,
  actor: AuthorityActor,
  composition: { id: string; purpose_id: string; channel: string },
  snapshot: {
    id: string;
    consent_id: string;
    subject_id: string;
    recipient_id: string;
  },
  intentId: string,
  scope: { tenantId: string; organizationId: string },
) {
  const rowWhere = {
    id: snapshot.id,
    tenant_id: scope.tenantId,
    organization_id: scope.organizationId,
  };
  // Claim first so a concurrent dispatcher can never produce a second effect;
  // a crash after the claim leaves 'dispatching' for reconciliation, never a resend.
  const claimed = await prisma.communication_audience_snapshots.updateMany({
    where: { ...rowWhere, status: 'eligible' },
    data: {
      status: 'dispatching',
      dispatch_intent_id: intentId,
      dispatched_by: actor.userId,
    },
  });
  if (claimed.count !== 1) return;
  const verdict = await recheckRecipient(
    prisma,
    scope,
    snapshot,
    composition.purpose_id,
    composition.channel,
  );
  const receipt = verdict.allowed ? sandbox.send(snapshot.id).receiptRef : null;
  await prisma.$transaction(async (tx) => {
    await tx.communication_audience_snapshots.updateMany({
      where: { ...rowWhere, status: 'dispatching' },
      data: {
        status: verdict.allowed ? 'sent_sandbox' : 'denied',
        denial_reason: verdict.allowed ? null : verdict.reason,
        sandbox_receipt_ref: receipt,
        dispatched_at: new Date(),
      },
    });
    await auditAuthority(
      tx,
      actor,
      scope.organizationId,
      'communication.audience.rechecked',
      'communication_audience_snapshot',
      snapshot.id,
      {
        composition_id: composition.id,
        outcome: verdict.allowed ? 'sent_sandbox' : verdict.reason,
      },
    );
  });
}
