import { ConflictException, ForbiddenException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { GuardianReviewDto } from './dto/guardian-review.dto';
import {
  endAccess,
  restoreAccess,
  takeAccessAway,
  type HeldPair,
} from './guardian-link-hold.helper';
import {
  caseRows,
  pairRows,
  type CaseRow,
  type ReviewScope,
} from './guardian-review-read.helper';

export function denyReview(): never {
  new Logger('GuardianReview').warn('Guardian review denied');
  throw new ForbiddenException({ code: 'GUARDIAN_REVIEW_DENIED' });
}

const stale = () =>
  new ConflictException({ code: 'GUARDIAN_REVIEW_CONFLICT' });

/** The case named by the request, or the facts for a new one. */
async function target(
  tx: Prisma.TransactionClient,
  scope: ReviewScope,
  body: GuardianReviewDto,
): Promise<{ row: CaseRow; fresh: boolean }> {
  if (body.case_id) {
    // One order everywhere: the learner, then the case, then read again.
    await tx.$queryRaw(Prisma.sql`SELECT s.id FROM public.students s
      WHERE s.tenant_id=${scope.tenant}::uuid AND s.id=(SELECT learner_id
        FROM public.guardian_link_cases WHERE tenant_id=${scope.tenant}::uuid
        AND id=${body.case_id}::uuid) FOR UPDATE`);
    await tx.$queryRaw(Prisma.sql`SELECT id FROM public.guardian_link_cases
      WHERE tenant_id=${scope.tenant}::uuid AND id=${body.case_id}::uuid FOR UPDATE`);
    const [row] = await caseRows(tx, scope, { id: body.case_id });
    // A party gets the same answer as a case that does not exist.
    if (!row || row.version !== body.expected_version) throw stale();
    return { row, fresh: false };
  }
  const { learner_id, party_type, party_id } = body;
  if (!learner_id || !party_type || !party_id) throw stale();
  // Serialises with link writers, which lock the learner too.
  await tx.$queryRaw(Prisma.sql`SELECT id FROM public.students
    WHERE tenant_id=${scope.tenant}::uuid AND id=${learner_id}::uuid FOR UPDATE`);
  const [pair] = await pairRows(tx, scope, {
    pair: { learner: learner_id, partyType: party_type, party: party_id },
  });
  if (!pair) throw stale();
  const user =
    party_type === 'principal'
      ? party_id
      : (
          await tx.guardians.findFirst({
            where: { id: party_id, tenant_id: scope.tenant },
            select: { user_id: true },
          })
        )?.user_id;
  return {
    fresh: true,
    row: {
      ...pair,
      id: body.intent_id,
      version: 0,
      state: 'new',
      user_id: user ?? null,
      held_by: null,
      held_at: null,
      proposed_by: null,
      overdue: false,
      new_person_added: false,
      reason: null,
      evidence: null,
    },
  };
}

/** One edge of the P3-34 table; returns the next state of the case. */
function next(row: CaseRow, body: GuardianReviewDto, actor: string) {
  const { state, held_by: holder, proposed_by: proposer } = row;
  const kept = {
    state,
    holder,
    proposer,
  };
  // An ended case is listed only to report a new person; nothing changes it.
  if (state === 'ended') throw stale();
  switch (body.action) {
    case 'hold':
      if (state !== 'new' && state !== 'proposed') throw stale();
      return { ...kept, state: 'held', holder: actor };
    case 'propose_end':
      if (proposer) throw stale();
      return {
        ...kept,
        state: state === 'new' ? 'proposed' : state,
        proposer: actor,
      };
    case 'withdraw':
    case 'reject':
      if (!proposer) throw stale();
      if ((body.action === 'withdraw') !== (proposer === actor)) denyReview();
      return {
        ...kept,
        state: state === 'proposed' ? 'closed' : state,
        proposer: null,
      };
    case 'confirm_end':
      if (!proposer) throw stale();
      if (actor === proposer || actor === holder) denyReview();
      return { ...kept, state: 'ended' };
    case 'lift':
      if (state !== 'held') throw stale();
      if (actor === holder || actor === proposer) denyReview();
      // A party nobody can identify may be held, never given back.
      if (!row.learner || !row.guardian) denyReview();
      return { ...kept, state: 'lifted', proposer: null };
  }
}

/** Another held or ended case of the same person and learner blocks a lift. */
async function heldElsewhere(
  tx: Prisma.TransactionClient,
  { tenant }: ReviewScope,
  row: CaseRow,
) {
  const [other] = await tx.$queryRaw<{ other?: boolean }[]>(Prisma.sql`
    WITH people AS (
      SELECT c.id, c.party_id, a.account
      FROM public.guardian_link_cases c
      LEFT JOIN public.guardians g ON c.party_type='guardian' AND g.tenant_id=c.tenant_id AND g.id=c.party_id
      CROSS JOIN LATERAL (VALUES (c.user_id), (g.user_id)) a(account)
      WHERE c.tenant_id=${tenant}::uuid AND c.learner_id=${row.learner_id}::uuid
        AND (c.id=${row.id}::uuid OR c.state IN ('held','ended'))
    )
    SELECT true AS other FROM people mine JOIN people theirs
      ON theirs.id<>mine.id AND (theirs.party_id=mine.party_id OR theirs.account=mine.account)
    WHERE mine.id=${row.id}::uuid LIMIT 1`);
  return other?.other === true;
}

export async function decideCase(
  tx: Prisma.TransactionClient,
  scope: ReviewScope,
  body: GuardianReviewDto,
  digest: string,
) {
  const { tenant, school, actor } = scope;
  const { row, fresh } = await target(tx, scope, body);
  const after = next(row, body, actor);
  if (body.action === 'lift' && (await heldElsewhere(tx, scope, row)))
    denyReview();
  const version = row.version + 1;
  const heldAt =
    body.action === 'hold' ? Prisma.sql`clock_timestamp()` : Prisma.sql`held_at`;
  if (fresh) {
    const inserted = await tx.$executeRaw(Prisma.sql`
      INSERT INTO public.guardian_link_cases
        (id,tenant_id,organization_id,learner_id,party_type,party_id,user_id,state,version,held_by,held_at,proposed_by)
      VALUES (${row.id}::uuid,${tenant}::uuid,${school}::uuid,${row.learner_id}::uuid,${row.party_type},
        ${row.party_id}::uuid,${row.user_id}::uuid,${after.state},${version},${after.holder}::uuid,
        ${body.action === 'hold' ? Prisma.sql`clock_timestamp()` : Prisma.sql`NULL`},${after.proposer}::uuid)
      ON CONFLICT DO NOTHING`);
    if (inserted !== 1) throw stale();
  } else {
    const updated = await tx.$executeRaw(Prisma.sql`
      UPDATE public.guardian_link_cases SET state=${after.state},version=${version},
        held_by=${after.holder}::uuid,held_at=${heldAt},proposed_by=${after.proposer}::uuid
      WHERE tenant_id=${tenant}::uuid AND id=${row.id}::uuid AND version=${row.version}`);
    if (updated !== 1) throw stale();
  }
  await tx.$executeRaw(Prisma.sql`
    INSERT INTO public.guardian_link_case_events
      (tenant_id,organization_id,case_id,version,action,actor_id,intent_id,request_digest,reason,evidence)
    VALUES (${tenant}::uuid,${school}::uuid,${row.id}::uuid,${version},${body.action},${actor}::uuid,
      ${body.intent_id}::uuid,${digest},${body.reason ?? null},${body.evidence ?? null})`);
  const pair: HeldPair = {
    tenant,
    school,
    actor,
    caseId: row.id,
    learner: row.learner_id,
    partyType: row.party_type,
    party: row.party_id,
    user: row.user_id,
  };
  const wasHeld = row.state === 'held';
  if (body.action === 'hold') await takeAccessAway(tx, pair);
  if (body.action === 'confirm_end') {
    if (!wasHeld) await takeAccessAway(tx, pair);
    await endAccess(tx, pair);
  }
  if (body.action === 'lift') await restoreAccess(tx, pair);
  return { outcome: after.state };
}
