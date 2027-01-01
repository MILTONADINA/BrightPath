import { randomUUID } from 'node:crypto';
import { beforeWrite } from '../common/errors/before-write.helper';
import { releasePickup } from './guardian-hold-pickup.helper';
import { lockGuardianDispatch } from './guardian-hold-recipient.helper';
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

const stale = () => new ConflictException({ code: 'GUARDIAN_REVIEW_CONFLICT' });

/** The case named by the request, or the facts for a new one. */
async function target(
  tx: Prisma.TransactionClient,
  scope: ReviewScope,
  body: GuardianReviewDto,
): Promise<{ row: CaseRow; fresh: boolean }> {
  if (body.case_id) {
    // One order everywhere: the learner, then the case, then read again.
    const [locked] = await tx.$queryRaw<
      { id: string }[]
    >(Prisma.sql`SELECT s.id FROM public.students s
      WHERE s.tenant_id=${scope.tenant}::uuid AND s.organization_id=${scope.school}::uuid AND s.id=(SELECT learner_id
        FROM public.guardian_link_cases WHERE tenant_id=${scope.tenant}::uuid
        AND id=${body.case_id}::uuid) FOR UPDATE`);
    if (!locked) throw stale();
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
    WHERE tenant_id=${scope.tenant}::uuid AND organization_id=${scope.school}::uuid AND id=${learner_id}::uuid FOR UPDATE`);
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
      origin: scope.school,
      participated: false,
      id: body.intent_id,
      version: 0,
      state: 'new',
      user_id: user ?? null,
      held_by: null,
      held_at: null,
      proposed_by: null,
      overdue: false,
      new_person_added: false,
      suspended_pickups: [],
      companions: [],
      group_id: null,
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
  // A release gives access back, so never by the person who held.
  if (body.action === 'release_pickup') {
    if (state !== 'held' && state !== 'ended') throw stale();
    if (row.companions.length)
      throw companionChanged(row.companions[0].guardian);
    if (row.participated) denyReview();
    if (actor === holder) denyReview();
    return { ...kept };
  }
  // Otherwise an ended case is only listed; nothing changes it.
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
      if (row.participated || actor === proposer || actor === holder)
        denyReview();
      return { ...kept, state: 'ended' };
    case 'lift':
      if (state !== 'held') throw stale();
      if (row.participated || actor === holder || actor === proposer)
        denyReview();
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
      SELECT c.id, c.party_id, c.group_id, c.state, c.person_aliases, a.account
      FROM public.guardian_link_cases c
      LEFT JOIN public.guardians g ON c.party_type='guardian' AND g.tenant_id=c.tenant_id AND g.id=c.party_id
      CROSS JOIN LATERAL (VALUES (c.user_id), (g.user_id)) a(account)
      WHERE c.tenant_id=${tenant}::uuid AND c.learner_id=${row.learner_id}::uuid
        AND (c.id=${row.id}::uuid OR c.state IN ('held','ended'))
    )
    SELECT true AS other FROM people mine JOIN people theirs
      ON theirs.id<>mine.id AND (theirs.party_id=mine.party_id OR theirs.account=mine.account
        OR theirs.person_aliases && mine.person_aliases)
      AND (theirs.state='ended' OR mine.group_id IS NULL OR theirs.group_id IS DISTINCT FROM mine.group_id)
    WHERE mine.id=${row.id}::uuid LIMIT 1`);
  return other?.other === true;
}

/** Writes one case edge and its event; access is changed by the caller. */
async function record(
  tx: Prisma.TransactionClient,
  scope: ReviewScope,
  body: GuardianReviewDto,
  digest: string,
  { row, fresh }: { row: CaseRow; fresh: boolean },
  after = next(row, body, scope.actor),
): Promise<{ state: string; pair: HeldPair; wasHeld: boolean }> {
  const { tenant, school, actor } = scope;
  const version = row.version + 1;
  const heldAt =
    body.action === 'hold'
      ? Prisma.sql`clock_timestamp()`
      : Prisma.sql`held_at`;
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
      (tenant_id,organization_id,deciding_school_id,case_id,version,action,actor_id,intent_id,request_digest,reason,evidence)
    VALUES (${tenant}::uuid,${row.origin}::uuid,${school}::uuid,${row.id}::uuid,${version},${body.action},${actor}::uuid,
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
  return { state: after.state, pair, wasHeld: row.state === 'held' };
}

/** A hold takes the ticked same-contact records with it, one case each. */
async function holdSameContact(
  tx: Prisma.TransactionClient,
  scope: ReviewScope,
  body: GuardianReviewDto,
  digest: string,
  row: CaseRow,
) {
  const left = new Set(body.leave_ids ?? []);
  const group = row.version === 0 ? body.intent_id : row.id;
  for (const { party_id } of row.same_contact ?? []) {
    if (left.has(party_id)) continue;
    const [open] = await tx.$queryRaw<{ id: string; version: number }[]>(
      Prisma.sql`SELECT id, version FROM public.guardian_link_cases
        WHERE tenant_id=${scope.tenant}::uuid AND learner_id=${row.learner_id}::uuid
          AND party_type='guardian' AND party_id=${party_id}::uuid AND state='proposed'`,
    );
    const request: GuardianReviewDto = {
      ...body,
      intent_id: randomUUID(),
      case_id: open?.id,
      expected_version: open?.version,
      learner_id: row.learner_id,
      party_type: 'guardian',
      party_id,
    };
    const other = await target(tx, scope, request);
    const { pair } = await record(tx, scope, request, digest, other);
    await takeAccessAway(tx, pair);
    await tx.$executeRaw(Prisma.sql`UPDATE public.guardian_link_cases
      SET group_id=${group}::uuid
      WHERE tenant_id=${scope.tenant}::uuid AND id IN (${group}::uuid, ${pair.caseId}::uuid)`);
  }
}

/**
 * The other held records of the same act, which a lift gives back together.
 * Each must be at the version the reviewer saw and free of its own proposal.
 */
async function liftCompanions(
  tx: Prisma.TransactionClient,
  scope: ReviewScope,
  body: GuardianReviewDto,
  digest: string,
  row: CaseRow,
) {
  const others = row.group_id
    ? await tx.$queryRaw<
        {
          id: string;
          version: number;
          proposed_by: string | null;
          name: string;
        }[]
      >(Prisma.sql`SELECT c.id, c.version, c.proposed_by,
          btrim(concat_ws(' ',g.first_name,g.last_name)) AS name
        FROM public.guardian_link_cases c
        LEFT JOIN public.guardians g ON g.tenant_id=c.tenant_id AND g.id=c.party_id
        WHERE c.tenant_id=${scope.tenant}::uuid AND c.group_id=${row.group_id}::uuid
          AND c.id<>${row.id}::uuid AND c.state='held' ORDER BY c.id`)
    : [];
  const seen = body.companions ?? [];
  if (seen.some((s) => !others.some((o) => o.id === s.case_id)))
    throw companionChanged('A record held with this one');
  const pairs: HeldPair[] = [];
  for (const other of others) {
    const version = seen.find((s) => s.case_id === other.id)?.expected_version;
    if (version !== other.version || other.proposed_by)
      throw companionChanged(other.name);
    const request = {
      ...body,
      intent_id: randomUUID(),
      case_id: other.id,
      expected_version: other.version,
      companions: undefined,
    };
    const found = await target(tx, scope, request);
    if (await heldElsewhere(tx, scope, found.row)) denyReview();
    pairs.push((await record(tx, scope, request, digest, found)).pair);
  }
  return pairs;
}

const companionChanged = (name: string) =>
  new ConflictException({
    code: 'GUARDIAN_COMPANION_CHANGED',
    message: `${name} is held with this record but has changed or has an open proposal. Decide it, reload, then lift.`,
  });

export async function decideCase(
  tx: Prisma.TransactionClient,
  scope: ReviewScope,
  body: GuardianReviewDto,
  digest: string,
) {
  const { found, after } = await beforeWrite(async () => {
    const selected = await target(tx, scope, body);
    if (body.action === 'hold' || body.action === 'confirm_end')
      await lockGuardianDispatch(tx, scope.tenant, 'hold');
    if (
      body.action === 'lift' &&
      (await heldElsewhere(tx, scope, selected.row))
    )
      denyReview();
    return { found: selected, after: next(selected.row, body, scope.actor) };
  });
  const { row } = found;
  const { state, pair, wasHeld } = await record(
    tx,
    scope,
    body,
    digest,
    found,
    after,
  );
  if (body.action === 'hold') {
    await takeAccessAway(tx, pair);
    await holdSameContact(tx, scope, body, digest, row);
  }
  if (
    body.action === 'release_pickup' &&
    !(await releasePickup(tx, pair, body.pickup_id as string))
  )
    throw stale();
  if (body.action === 'confirm_end') {
    if (!wasHeld) await takeAccessAway(tx, pair);
    await endAccess(tx, pair);
  }
  if (body.action === 'lift') {
    // Every case reads lifted before any row returns: the fence sees contacts.
    const others = await liftCompanions(tx, scope, body, digest, row);
    for (const each of [pair, ...others]) await restoreAccess(tx, each);
  }
  return { outcome: state };
}
