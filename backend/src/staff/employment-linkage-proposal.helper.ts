import { ForbiddenException } from '@nestjs/common';
import { EMPLOYMENT_CAPABILITIES } from '../common/capabilities/employment-relationships.capabilities';
import { beforeWrite } from '../common/errors/before-write.helper';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  type ActorOrganizationScope,
  scopeCoversOrganization,
} from '../common/organization-scope.helper';
import type {
  EmploymentLinkageConfirmDto,
  EmploymentLinkageProposeDto,
} from './dto/employment-linkage-proposal.dto';
import {
  employmentNotFound,
  type EmploymentTx,
  replayOrRefuse,
  writeEmploymentAudit,
} from './employment-relationships.helper';
import {
  type EmploymentActor,
  fenceEmploymentWrite,
  isOwnStaffRecord,
  ownCaseRefused,
} from './employment-write-fence.helper';

const VERIFY = EMPLOYMENT_CAPABILITIES.LINKAGE_VERIFY;

function changed(): DomainException {
  return new DomainException(
    ErrorCode.EMPLOYMENT_VERSION_CONFLICT,
    'This proposal changed while you were reading it; reload and try again',
  );
}

/** The answer this intent already got, when it asked for exactly this. */
async function replayed(
  tx: EmploymentTx,
  actor: EmploymentActor,
  organizationId: string,
  asked: { intentId: string; act: 'propose' | 'confirm'; content: string },
) {
  const intent = await tx.hr_linkage_intents.findFirst({
    where: { tenant_id: actor.tenantId, intent_id: asked.intentId },
  });
  if (!intent) return null;
  replayOrRefuse(
    intent,
    intent.actor_id === actor.actorId &&
      intent.organization_id === organizationId &&
      intent.act === asked.act &&
      intent.content === asked.content,
  );
  return {
    id: intent.proposal_id,
    organization_id: organizationId,
    version: intent.version,
    state: asked.act === 'confirm' ? 'confirmed' : 'proposed',
    acted_by: actor.actorId,
  };
}

/** Both records exist at this school and neither is the caller's own. */
async function assertPair(
  tx: EmploymentTx,
  actor: EmploymentActor,
  organizationId: string,
  ids: [string, string],
): Promise<void> {
  const rows = await tx.staff.findMany({
    where: {
      tenant_id: actor.tenantId,
      organization_id: organizationId,
      deleted_at: null,
      id: { in: ids },
    },
    select: { id: true },
    take: 2,
  });
  if (ids[0] === ids[1] || rows.length !== 2) throw employmentNotFound();
  if (await isOwnStaffRecord(tx, actor.tenantId, ids, actor.actorId))
    throw ownCaseRefused();
}

async function record(
  tx: EmploymentTx,
  actor: EmploymentActor,
  row: { id: string; organization_id: string; version: number; state: string },
  intent: { intentId: string; act: 'propose' | 'confirm'; content: string },
) {
  await tx.hr_linkage_intents.create({
    data: {
      tenant_id: actor.tenantId,
      organization_id: row.organization_id,
      intent_id: intent.intentId,
      actor_id: actor.actorId,
      act: intent.act,
      content: intent.content,
      proposal_id: row.id,
      version: row.version,
    },
  });
  await writeEmploymentAudit(tx, {
    tenantId: actor.tenantId,
    organizationId: row.organization_id,
    actorId: actor.actorId,
    action: `employment.linkage.${intent.act}`,
    resourceType: 'hr_linkage_proposal',
    resourceId: row.id,
  });
  return {
    id: row.id,
    organization_id: row.organization_id,
    version: row.version,
    state: row.state,
    acted_by: actor.actorId,
  };
}

export async function proposeIn(
  tx: EmploymentTx,
  actor: EmploymentActor,
  scope: ActorOrganizationScope,
  dto: EmploymentLinkageProposeDto,
) {
  const organizationId = dto.organization_id;
  const pair = [dto.left_staff_id, dto.right_staff_id].sort() as [
    string,
    string,
  ];
  const intent = {
    intentId: dto.intent_id,
    act: 'propose' as const,
    content: `${pair[0]}|${pair[1]}|${dto.proof_class}`,
  };
  const checked = await beforeWrite(async () => {
    if (!scopeCoversOrganization(scope, organizationId))
      throw employmentNotFound();
    await fenceEmploymentWrite(tx, actor, organizationId, VERIFY);
    const replay = await replayed(tx, actor, organizationId, intent);
    if (replay) return { replay, existing: null };
    await assertPair(tx, actor, organizationId, pair);
    const existing = await tx.hr_linkage_proposals.findFirst({
      where: {
        tenant_id: actor.tenantId,
        organization_id: organizationId,
        left_staff_id: pair[0],
        right_staff_id: pair[1],
      },
    });
    if (existing?.state === 'confirmed') throw changed();
    return { replay: null, existing };
  });
  if (checked.replay) return checked.replay;
  const { existing } = checked;
  // Every editor is an author and may not confirm.
  const row = existing
    ? await tx.hr_linkage_proposals.update({
        where: { id: existing.id, tenant_id: actor.tenantId },
        data: {
          proof_class: dto.proof_class,
          version: existing.version + 1,
          authors: [...new Set([...existing.authors, actor.actorId])],
        },
      })
    : await tx.hr_linkage_proposals.create({
        data: {
          tenant_id: actor.tenantId,
          organization_id: organizationId,
          left_staff_id: pair[0],
          right_staff_id: pair[1],
          proof_class: dto.proof_class,
          version: 1,
          authors: [actor.actorId],
          state: 'proposed',
        },
      });
  return record(tx, actor, row, intent);
}

export async function confirmIn(
  tx: EmploymentTx,
  actor: EmploymentActor,
  scope: ActorOrganizationScope,
  proposalId: string,
  dto: EmploymentLinkageConfirmDto,
) {
  const intent = {
    intentId: dto.intent_id,
    act: 'confirm' as const,
    content: `${proposalId}|${dto.expected_version}`,
  };
  const checked = await beforeWrite(async () => {
    const where = { id: proposalId, tenant_id: actor.tenantId };
    const found = await tx.hr_linkage_proposals.findFirst({ where });
    if (!found || !scopeCoversOrganization(scope, found.organization_id))
      throw employmentNotFound();
    await fenceEmploymentWrite(tx, actor, found.organization_id, VERIFY);
    const replay = await replayed(tx, actor, found.organization_id, intent);
    if (replay) return { replay, found };
    // Read again under the lock: the version compared is the one published.
    const current = await tx.hr_linkage_proposals.findFirst({ where });
    if (
      !current ||
      current.state !== 'proposed' ||
      current.version !== dto.expected_version
    )
      throw changed();
    if (current.authors.includes(actor.actorId)) {
      throw new ForbiddenException({
        code: ErrorCode.AUTH_ROLE_INSUFFICIENT,
        message: 'Whoever proposed this link cannot confirm it.',
      });
    }
    await assertPair(tx, actor, current.organization_id, [
      current.left_staff_id,
      current.right_staff_id,
    ]);
    return { replay: null, found: current };
  });
  if (checked.replay) return checked.replay;
  const proposal = checked.found;
  const link = await tx.hr_linkages.create({
    data: {
      tenant_id: actor.tenantId,
      organization_id: proposal.organization_id,
      scope_kind: 'LEAF',
      kind: 'same_person',
      left_ref: proposal.left_staff_id,
      right_ref: proposal.right_staff_id,
      proof_ref: proposal.proof_class,
      requested_by: proposal.authors[proposal.authors.length - 1],
      verified_by: actor.actorId,
      intent_id: dto.intent_id,
    },
  });
  const row = await tx.hr_linkage_proposals.update({
    where: { id: proposal.id, tenant_id: actor.tenantId },
    data: {
      state: 'confirmed',
      confirmed_by: actor.actorId,
      linkage_id: link.id,
    },
  });
  return record(tx, actor, row, intent);
}
