import { createHash, randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { bumpPrincipalAuthority } from '../tenancy-lifecycle/authority-generation-bump.helper';
import { applyRelationshipTransition } from './learner-relationship-transition.helper';
import { appendRelationshipFacts } from './learner-relationship-write.helper';

export interface HeldPair {
  tenant: string;
  school: string;
  actor: string;
  caseId: string;
  learner: string;
  partyType: string;
  party: string;
  user: string | null;
}

/** The person's accounts: the one at the hold and the one the record has now. */
function accounts(p: HeldPair) {
  return Prisma.sql`SELECT ${p.user}::uuid UNION SELECT a.user_id FROM public.guardians a
    WHERE a.tenant_id=${p.tenant}::uuid AND a.id=${p.party}::uuid`;
}

/** Every guardian record of the same person: one account may own several. */
function guardianIds(p: HeldPair) {
  return Prisma.sql`SELECT g.id FROM public.guardians g WHERE g.tenant_id=${p.tenant}::uuid
    AND (g.id=${p.party}::uuid OR g.user_id IN (${accounts(p)}))`;
}

function relationshipRows(
  tx: Prisma.TransactionClient,
  p: HeldPair,
  states: string[],
) {
  return tx.$queryRaw<
    { id: string; version: number; state: string }[]
  >(Prisma.sql`
    SELECT r.id, r.version, r.state FROM public.learner_relationships r
    WHERE r.tenant_id=${p.tenant}::uuid AND r.organization_id=${p.school}::uuid
      AND r.learner_id=${p.learner}::uuid AND r.state IN (${Prisma.join(states)})
      AND ((r.party_type='guardian' AND r.party_id IN (${guardianIds(p)}))
        OR (r.party_type='principal' AND r.party_id IN (${accounts(p)})))
    ORDER BY r.id FOR UPDATE`);
}

async function transition(
  tx: Prisma.TransactionClient,
  p: HeldPair,
  row: { id: string; version: number },
  kind: 'dispute' | 'revoke',
) {
  const intent = randomUUID();
  await applyRelationshipTransition(
    tx,
    {
      tenantId: p.tenant,
      actorUserId: p.actor,
      scope: { tenantWide: false, organizationIds: [p.school] },
    },
    row.id,
    {
      intent_id: intent,
      expected_version: row.version,
      transition: kind,
      evidence_ref: p.caseId,
    },
    createHash('sha256').update(intent).digest('hex'),
  );
}

async function bump(tx: Prisma.TransactionClient, p: HeldPair) {
  const rows = await tx.$queryRaw<{ id: string }[]>(Prisma.sql`
    SELECT x.id FROM (${accounts(p)}) x(id) WHERE x.id IS NOT NULL`);
  for (const { id } of rows)
    await bumpPrincipalAuthority(tx, {
      tenantId: p.tenant,
      principalId: id,
      reason: 'LEARNER_RELATIONSHIP',
      actorUserId: p.actor,
    });
}

/** A pickup authority can only be revoked, so a lift issues it again. */
async function stopHandovers(
  tx: Prisma.TransactionClient,
  p: HeldPair,
  key: Prisma.Sql,
) {
  const live = Prisma.sql`tenant_id=${p.tenant}::uuid AND student_id=${p.learner}::uuid
    AND revoked_at IS NULL AND (valid_to IS NULL OR valid_to > now())
    AND recipient_ref IN (SELECT x.id::text FROM (${guardianIds(p)}) x(id)
      UNION SELECT y.id::text FROM (${accounts(p)}) y(id))`;
  await tx.$executeRaw(Prisma.sql`
    INSERT INTO public.guardian_link_held_rows (tenant_id,organization_id,case_id,source,row_id)
    SELECT ${key},'handover',id FROM public.transport_handover_authorities WHERE ${live}`);
  await tx.$executeRaw(Prisma.sql`
    UPDATE public.transport_handover_authorities SET revoked_at=now() WHERE ${live}`);
}

/** Copy every row that gives this person access to the learner, then remove it. */
export async function takeAccessAway(
  tx: Prisma.TransactionClient,
  p: HeldPair,
): Promise<void> {
  // An account link to this record waits here, so it is seen or fenced.
  await tx.$queryRaw(Prisma.sql`SELECT id FROM public.guardians
    WHERE tenant_id=${p.tenant}::uuid AND id=${p.party}::uuid FOR NO KEY UPDATE`);
  const key = Prisma.sql`${p.tenant}::uuid,${p.school}::uuid,${p.caseId}::uuid`;
  const links = Prisma.sql`tenant_id=${p.tenant}::uuid AND student_id=${p.learner}::uuid
    AND guardian_id IN (${guardianIds(p)})`;
  await tx.$executeRaw(Prisma.sql`
    INSERT INTO public.guardian_link_held_rows (tenant_id,organization_id,case_id,source,row_id,
      guardian_id,relationship,is_primary_contact,is_emergency_contact,can_pickup,custody_rights,notes,row_created_at)
    SELECT ${key},'link',id,guardian_id,relationship,is_primary_contact,is_emergency_contact,
      can_pickup,custody_rights,notes,created_at FROM public.student_guardians WHERE ${links}`);
  await tx.$executeRaw(
    Prisma.sql`DELETE FROM public.student_guardians WHERE ${links}`,
  );
  {
    const account = Prisma.sql`tenant_id=${p.tenant}::uuid AND student_id=${p.learner}::uuid
      AND parent_id IN (${accounts(p)})`;
    await tx.$executeRaw(Prisma.sql`
      INSERT INTO public.guardian_link_held_rows (tenant_id,organization_id,case_id,source,row_id,
        guardian_id,relationship,is_primary_contact,is_emergency_contact,can_pickup,receives_reports,receives_financial,row_created_at)
      SELECT ${key},'account_link',id,parent_id,relationship,is_primary,is_emergency_contact,can_pickup,
        receives_reports,receives_financial,created_at FROM public.parent_student_links WHERE ${account}`);
    await tx.$executeRaw(
      Prisma.sql`DELETE FROM public.parent_student_links WHERE ${account}`,
    );
  }
  await stopHandovers(tx, p, key);
  for (const row of await relationshipRows(tx, p, ['active', 'narrowed'])) {
    await tx.$executeRaw(Prisma.sql`
      INSERT INTO public.guardian_link_held_rows (tenant_id,organization_id,case_id,source,row_id,prior_state)
      VALUES (${key},'relationship',${row.id}::uuid,${row.state})`);
    await transition(tx, p, row, 'dispute');
  }
  await bump(tx, p);
}

/** Ending is for good: no relationship of the pair stays open. */
export async function endAccess(
  tx: Prisma.TransactionClient,
  p: HeldPair,
): Promise<void> {
  const open = ['active', 'narrowed', 'disputed'];
  for (const row of await relationshipRows(tx, p, open))
    await transition(tx, p, row, 'revoke');
  await bump(tx, p);
}

/** Put back exactly the held rows. The case must already read `lifted`. */
export async function restoreAccess(
  tx: Prisma.TransactionClient,
  p: HeldPair,
): Promise<void> {
  const held = Prisma.sql`h.tenant_id=${p.tenant}::uuid AND h.case_id=${p.caseId}::uuid`;
  // A second primary contact chosen meanwhile stays the only one.
  await tx.$executeRaw(Prisma.sql`
    INSERT INTO public.student_guardians (id,tenant_id,student_id,guardian_id,relationship,
      is_primary_contact,is_emergency_contact,can_pickup,custody_rights,notes,created_at)
    SELECT h.row_id,h.tenant_id,${p.learner}::uuid,h.guardian_id,h.relationship,
      h.is_primary_contact AND NOT EXISTS (SELECT 1 FROM public.student_guardians o
        WHERE o.tenant_id=h.tenant_id AND o.student_id=${p.learner}::uuid AND o.is_primary_contact),
      h.is_emergency_contact,h.can_pickup,h.custody_rights,h.notes,h.row_created_at
    FROM public.guardian_link_held_rows h
    JOIN public.guardians g ON g.tenant_id=h.tenant_id AND g.id=h.guardian_id
    WHERE ${held} AND h.source='link' ON CONFLICT DO NOTHING`);
  await tx.$executeRaw(Prisma.sql`
      INSERT INTO public.parent_student_links (id,tenant_id,parent_id,student_id,relationship,
        is_primary,is_emergency_contact,can_pickup,receives_reports,receives_financial,created_at)
      SELECT h.row_id,h.tenant_id,h.guardian_id,${p.learner}::uuid,h.relationship,
        h.is_primary_contact,h.is_emergency_contact,h.can_pickup,h.receives_reports,h.receives_financial,h.row_created_at
      FROM public.guardian_link_held_rows h WHERE ${held} AND h.source='account_link' ON CONFLICT DO NOTHING`);
  await tx.$executeRaw(Prisma.sql`
    INSERT INTO public.transport_handover_authorities
      (tenant_id,organization_id,student_id,recipient_ref,valid_from,valid_to,created_by)
    SELECT a.tenant_id,a.organization_id,a.student_id,a.recipient_ref,
      greatest(a.valid_from,now()),a.valid_to,${p.actor}::uuid
    FROM public.guardian_link_held_rows h
    JOIN public.transport_handover_authorities a ON a.tenant_id=h.tenant_id AND a.id=h.row_id
    WHERE ${held} AND h.source='handover' AND (a.valid_to IS NULL OR a.valid_to > now())`);
  const rows = await tx.$queryRaw<{ row_id: string; prior_state: string }[]>(
    Prisma.sql`SELECT h.row_id, h.prior_state FROM public.guardian_link_held_rows h
      WHERE ${held} AND h.source='relationship'`,
  );
  for (const { row_id: id, prior_state: state } of rows) {
    const current = await tx.learner_relationships.findFirst({
      where: {
        id,
        tenant_id: p.tenant,
        organization_id: p.school,
        state: 'disputed',
      },
    });
    if (!current) continue;
    const version = current.version + 1;
    await tx.learner_relationships.updateMany({
      where: { id, tenant_id: p.tenant, version: current.version },
      data: { state, version, updated_at: new Date() },
    });
    const intent = randomUUID();
    await appendRelationshipFacts(tx, {
      tenantId: p.tenant,
      organizationId: p.school,
      relationshipId: id,
      version,
      transition: 'establish',
      state: state as 'active' | 'narrowed',
      effectiveFrom: current.effective_from,
      effectiveTo: current.effective_to,
      evidenceRef: p.caseId,
      actorUserId: p.actor,
      intentId: intent,
      digest: createHash('sha256').update(intent).digest('hex'),
    });
  }
  await bump(tx, p);
}
