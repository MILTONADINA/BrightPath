import type { Request } from 'express';
import type { NamedApproverService } from '../../approver-grants/named-approver.service';
import {
  assertConductPrincipal,
  assertIndependent,
  authorityDenied,
  authorizeConductCeremony,
  versionConflict,
  type ConductAuthorityTx,
} from './conduct-authority-ceremony.helper';
import { intakeRequestDigest } from './conduct-intake.helper';
import { loadPurposeGrant } from './conduct-purpose-grant-write.helper';
import { reviewActor } from './conduct-review-access.helper';
import type { ConductReviewDto } from './conduct-review.dto';
import { reviewTransition } from './conduct-review.helper';

export async function prepare(
  tx: ConductAuthorityTx,
  req: Request,
  dto: ConductReviewDto,
  named: NamedApproverService,
) {
  const { actor, scope, now } = await reviewActor(tx, req, dto.organization_id);
  const safety = dto.family === 'safety';
  await authorizeConductCeremony(
    named,
    tx,
    actor,
    dto,
    safety ? 'safety.appoint' : 'purpose.issue',
    now,
  );
  assertIndependent(actor, dto.principal_id);
  const person = actor.principalId;
  const digest = intakeRequestDigest([scope, person, dto]);
  const store = tx.conduct_record_reviews;
  const prior = await store.findFirst({
    where: { ...scope, intent_id: dto.intent_id },
    include: { next: { select: { id: true } } },
  });
  if (
    prior &&
    (prior.request_digest !== digest || prior.next || prior.actor_id !== person)
  )
    versionConflict();
  const incident = dto.behavior_incident_id ?? null;
  const measure = dto.measure_id ?? null;
  const expires = dto.expires_at ? new Date(dto.expires_at) : null;
  if (
    safety
      ? !measure || !incident || dto.partition || expires
      : measure ||
        !dto.partition ||
        !expires ||
        (dto.act !== 'end' && !(expires > now))
  )
    authorityDenied();
  const current = await store.findFirst({
    where: {
      ...scope,
      family: dto.family,
      next: null,
      ...(safety
        ? { measure_id: measure }
        : {
            principal_id: dto.principal_id,
            partition: dto.partition,
            behavior_incident_id: incident,
          }),
    },
  });
  if (
    current &&
    current.principal_id !== dto.principal_id.toLowerCase() &&
    current.act !== 'end'
  )
    versionConflict();
  if (dto.act !== 'end')
    await assertConductPrincipal(
      tx,
      actor,
      scope.organization_id,
      dto.principal_id,
    );
  let student = current?.student_id ?? null;
  if (incident && dto.act !== 'end') {
    const record = await tx.behavior_incidents.findFirst({
      where: {
        id: incident,
        tenant_id: actor.tenantId,
        deleted_at: null,
        students: { ...scope, deleted_at: null },
      },
      select: { student_id: true },
    });
    if (!record || record.student_id === person) authorityDenied();
    student = record.student_id;
    if (
      measure &&
      !(await tx.conduct_protective_measures.findFirst({
        where: {
          ...scope,
          id: measure,
          student_id: student,
          behavior_incident_id: incident,
          expires_at: { gt: now },
        },
        select: { id: true },
      }))
    )
      authorityDenied();
  }
  if (
    current &&
    dto.act !== 'draft' &&
    (current.student_id !== student ||
      current.behavior_incident_id !== incident ||
      current.expires_at?.getTime() !== expires?.getTime() ||
      current.policy_version_id !== dto.policy_version_id)
  )
    versionConflict();
  if (prior) {
    if (prior.id !== current?.id || prior.act === 'end') authorityDenied();
    if (
      prior.purpose_grant_id &&
      !(await tx.conduct_purpose_grants.findFirst({
        where: {
          ...scope,
          id: prior.purpose_grant_id,
          withdrawals: { none: {} },
          expires_at: { gt: now },
        },
        select: { id: true },
      }))
    )
      authorityDenied();
    return { receipt: { id: prior.id, version: prior.version } };
  }
  const version = reviewTransition(
    current?.act === 'end' ? null : current,
    dto,
    person,
  );
  const target =
    current?.act === 'approve' && current.purpose_grant_id
      ? await loadPurposeGrant(tx, actor, dto, current.purpose_grant_id)
      : null;
  if (
    target &&
    (await tx.conduct_purpose_withdrawals.findFirst({
      where: { ...scope, grant_id: target.id },
    }))
  )
    versionConflict();
  const data = {
    ...scope,
    version,
    previous_id: current?.id ?? null,
    actor_id: person,
    author_id:
      dto.act === 'draft' ? person : (current?.author_id ?? authorityDenied()),
    family: dto.family,
    act: dto.act,
    principal_id: dto.principal_id,
    request_digest: digest,
    intent_id: dto.intent_id,
    reason_code: dto.reason_code,
    authority_grant_id: dto.authority_grant_id,
    authority_version: dto.expected_authority_version,
    policy_version_id: dto.policy_version_id,
    measure_id: measure,
    student_id: student,
    behavior_incident_id: incident,
    partition: dto.partition ?? null,
    expires_at: expires,
    created_at: now,
  };
  return { data, target, actor, now, digest };
}
