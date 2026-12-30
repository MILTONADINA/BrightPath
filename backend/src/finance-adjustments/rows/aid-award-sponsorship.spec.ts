import { Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { FINANCE_ADJUSTMENTS_LIST_A } from '../../auth/role-grants/role-grant-module-adapters';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { AidAwardSponsorshipsController } from '../aid-award-sponsorships.controller';
import {
  FinanceAdjustmentsAidDecisionDto,
  FinanceAdjustmentsAidSponsorLinkDto,
} from '../dto/finance-adjustments-aid.dto';
import { FinanceAdjustmentsAdmissionGuard } from '../finance-adjustments-admission.guard';
import {
  findFinanceAdjustmentsOperation,
  isFinanceAdjustmentsOperationAdmitted,
} from '../finance-adjustments.catalogue';
import {
  AWARD,
  AWARD_TWO,
  NEW_INTENT,
  NEW_INTENT_2,
  NEW_INTENT_3,
  OTHER_SPONSOR,
  REL,
  SPONSOR,
  SPONSOR_B,
  query,
  sponsorWorld,
  uuid,
} from './sponsor-credit-fixtures';
import {
  OTHER_SCHOOL,
  PREPARER,
  SCHOOL,
  TENANT,
  principal,
} from './row-fixtures';

/**
 * FR-016 (BP-AID-CREDIT-001): a sponsor reads only the credits of awards LINKED
 * to its own sponsor relationship. The link is one aid_award_sponsorships row
 * per (award, sponsor relationship), written in the award's own transaction
 * or by one finance operation for an existing award.
 *
 * The Prisma double evaluates the exact predicates the services send and
 * enforces the unique constraints the database enforces, so these tests prove
 * the services ask the store the right question and fail closed. What they do
 * NOT prove (real PostgreSQL needed): that two connections racing the same
 * first write are serialised by the unique indexes, that the composite foreign
 * keys reject a cross-school or cross-tenant row, and that the append-only
 * trigger refuses UPDATE/DELETE. The unique, foreign-key and trigger parts are
 * proven against the real migration in
 * supabase/migrations/tests/aid_award_sponsorships.test.mjs (PGlite, one
 * connection); true two-connection concurrency is not run here.
 */
const REQ =
  'BP-AID-CREDIT-001 BP-AID-CREDIT-AC-001 BP-BLUEPRINT-0273-R01-AC-001 FR-016 US-18.7';

const sponsor = (actorId = SPONSOR, over: Record<string, string> = {}) =>
  principal({ operationId: 'aid.credit.sponsor_read', actorId, ...over });
const finance = (operationId = 'aid.award.sponsor_link') =>
  principal({ operationId, actorId: PREPARER });
const link = (relationship: string, intent = NEW_INTENT) => ({
  intent_id: intent,
  sponsor_relationship_id: relationship,
});
const awardsOf = (page: { items: Array<{ award_id: string }> }) =>
  [...new Set(page.items.map((item) => item.award_id))].sort();

async function caughtBy(call: () => Promise<unknown>): Promise<unknown> {
  try {
    await call();
  } catch (error) {
    return error;
  }
  return undefined;
}

const code = (error: unknown) => (error as DomainException).code;
const message = (error: unknown) => (error as DomainException).message;

type World = ReturnType<typeof sponsorWorld>;
const moneyOf = (world: World) =>
  JSON.stringify(
    [world.credits, world.decisions.map((d) => [d.id, d.award_minor])],
    (_key, value: unknown) =>
      typeof value === 'bigint' ? value.toString() : value,
  );

describe('FR-016 a sponsor reads only the credits linked to its own sponsorship', () => {
  it(`${REQ} sponsor link: two sponsors of one learner each see only the credits of the awards linked to their own relationship`, async () => {
    const world = sponsorWorld({ twoSponsors: true });
    const a = await world.service.list(sponsor(), query({ limit: 100 }));
    const b = await world.service.list(
      sponsor(SPONSOR_B),
      query({ limit: 100 }),
    );
    expect(awardsOf(a)).toEqual([AWARD.sponsored, AWARD_TWO.shared].sort());
    expect(awardsOf(b)).toEqual([AWARD_TWO.rival, AWARD_TWO.shared].sort());
    expect(a.items.map((i) => i.amount).sort()).toEqual(
      ['10.00', '25.50', '40.00', '6.00'].sort(),
    );
    expect(b.items.map((i) => i.amount).sort()).toEqual(['6.00', '8.00']);
  });

  it(`${REQ} sponsor link: an award with no link is shown to no sponsor, a named unlinked award is refused like an unknown one, and no count reveals it`, async () => {
    const world = sponsorWorld({ twoSponsors: true });
    const everything = [
      await world.service.list(sponsor(), query({ limit: 100 })),
      await world.service.list(sponsor(SPONSOR_B), query({ limit: 100 })),
    ];
    for (const page of everything) {
      expect(awardsOf(page)).not.toContain(AWARD_TWO.unlinked);
      expect(Object.keys(page).sort()).toEqual(
        ['completeness', 'items', 'next_cursor', 'pagination'].sort(),
      );
      expect(JSON.stringify(page)).not.toContain('7.00');
    }
    const unknown = await caughtBy(() =>
      world.service.list(sponsor(), query({ award_id: uuid(998) })),
    );
    for (const [who, award] of [
      [SPONSOR, AWARD_TWO.unlinked],
      [SPONSOR_B, AWARD_TWO.unlinked],
      [SPONSOR, AWARD_TWO.rival],
      [SPONSOR_B, AWARD.sponsored],
    ] as const) {
      const denied = await caughtBy(() =>
        world.service.list(sponsor(who), query({ award_id: award })),
      );
      expect(code(denied)).toBe(ErrorCode.FINANCE_RESOURCE_NOT_FOUND);
      expect(message(denied)).toBe(message(unknown));
    }
    // Paging by a cursor never discloses the hidden credit's position either.
    const paged: string[] = [];
    let after: string | undefined;
    do {
      const page = await world.service.list(
        sponsor(),
        query({ limit: 1, after }),
      );
      paged.push(...page.items.map((i) => i.amount));
      after = page.next_cursor ?? undefined;
    } while (after);
    expect(paged.sort()).toEqual(['10.00', '25.50', '40.00', '6.00'].sort());
  });

  it(`${REQ} sponsor link: every existing award has no link, so the read answers an empty page to every sponsor`, async () => {
    const world = sponsorWorld();
    world.sponsorships.splice(0, world.sponsorships.length);
    for (const who of [SPONSOR, SPONSOR_B, OTHER_SPONSOR]) {
      expect(await world.service.list(sponsor(who), query())).toEqual({
        items: [],
        pagination: 'LIVE_KEYSET',
        next_cursor: null,
        completeness: 'COMPLETE',
      });
    }
  });

  it(`${REQ} sponsor link: a revoked or ended relationship ends the read at the next request while the other sponsor is unaffected`, async () => {
    const world = sponsorWorld({ twoSponsors: true });
    expect(
      (await world.service.list(sponsor(), query({ limit: 100 }))).items,
    ).toHaveLength(4);
    const mine = world.relationships.find((r) => r.id === REL.sponsored)!;
    mine.state = 'revoked';
    expect(
      (await world.service.list(sponsor(), query({ limit: 100 }))).items,
    ).toEqual([]);
    // The link row is still there: the read ends because the relationship is not live.
    expect(
      world.sponsorships.some(
        (l) => l.sponsor_relationship_id === REL.sponsored,
      ),
    ).toBe(true);
    expect(
      (await world.service.list(sponsor(SPONSOR_B), query({ limit: 100 })))
        .items,
    ).toHaveLength(2);
    mine.state = 'active';
    mine.effective_to = new Date(Date.now() - 1000);
    expect(
      (await world.service.list(sponsor(), query({ limit: 100 }))).items,
    ).toEqual([]);
  });

  it(`${REQ} sponsor link: a link whose relationship belongs to another learner than the award's learner discloses nothing`, async () => {
    const world = sponsorWorld();
    // Forged row (the write refuses it; the read must not rely on that): the
    // award of the unrelated learner linked to the sponsor's relationship with
    // a different learner.
    world.sponsorships.push({
      id: uuid(990),
      tenant_id: TENANT,
      organization_id: SCHOOL,
      award_id: AWARD.unrelated,
      sponsor_relationship_id: REL.sponsored,
      created_by: 'finance',
      intent_id: uuid(991),
      request_digest: 'x',
      created_at: new Date(),
    });
    const page = await world.service.list(sponsor(), query({ limit: 100 }));
    expect(awardsOf(page)).toEqual([AWARD.sponsored]);
  });

  it(`${REQ} sponsor link: recording a link makes exactly that award readable by exactly that sponsor`, async () => {
    const world = sponsorWorld({ twoSponsors: true });
    const made = await world.links.link(
      finance(),
      AWARD_TWO.unlinked,
      link(REL.sponsorB),
    );
    expect(made).toMatchObject({ record: 'sponsorship', replayed: false });
    expect(
      world.sponsorships.filter((l) => l.award_id === AWARD_TWO.unlinked),
    ).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        award_id: AWARD_TWO.unlinked,
        sponsor_relationship_id: REL.sponsorB,
        created_by: PREPARER,
        intent_id: NEW_INTENT,
        id: made.id,
      }),
    ]);
    const a = await world.service.list(sponsor(), query({ limit: 100 }));
    const b = await world.service.list(
      sponsor(SPONSOR_B),
      query({ limit: 100 }),
    );
    expect(awardsOf(a)).not.toContain(AWARD_TWO.unlinked);
    expect(awardsOf(b)).toContain(AWARD_TWO.unlinked);
    expect(
      world.audits.filter((a) => a.action !== 'aid.credit.sponsor_read'),
    ).toEqual([
      expect.objectContaining({
        action: 'aid.award.sponsorship_linked',
        resource_type: 'aid_award_sponsorship',
        resource_id: made.id,
        tenant_id: TENANT,
        user_id: PREPARER,
      }),
    ]);
  });

  it(`${REQ} sponsor link: a sponsorship of another learner, tenant, school, purpose, party type or an ended relationship is refused with the unknown answer and nothing is written`, async () => {
    const world = sponsorWorld({ twoSponsors: true });
    const unknown = await caughtBy(() =>
      world.links.link(finance(), AWARD_TWO.unlinked, link(uuid(997))),
    );
    expect(code(unknown)).toBe(ErrorCode.FINANCE_RESOURCE_NOT_FOUND);
    const cases: Array<[string, string]> = [
      ['another learner, same school', REL.declined],
      ['another school', REL.siblingSchool],
      ['another tenant', REL.otherTenant],
      ['wrong purpose', REL.wrongPurpose],
      ['guardian party', REL.unrelated],
      ['ended', REL.ended],
      ['disputed', REL.disputed],
    ];
    for (const [, relationship] of cases) {
      const refusal = await caughtBy(() =>
        world.links.link(finance(), AWARD_TWO.unlinked, link(relationship)),
      );
      expect(code(refusal)).toBe(ErrorCode.FINANCE_RESOURCE_NOT_FOUND);
      expect(message(refusal)).toBe(message(unknown));
    }
    // An award of another school or tenant FOR THE SAME LEARNER as the
    // relationship (so only the award's own scope can refuse it), or an unknown
    // award, answers the same.
    const crossAwards = world.decisions
      .filter((d) => /^app-cross/.test(String(d.application_id)))
      .map((d) => d.id as string);
    expect(crossAwards).toHaveLength(2);
    world.sponsorships.splice(
      0,
      world.sponsorships.length,
      ...world.sponsorships.filter(
        (l) => !crossAwards.includes(l.award_id as string),
      ),
    );
    for (const award of [
      AWARD.siblingSchool,
      AWARD.otherTenant,
      ...crossAwards,
      uuid(996),
    ]) {
      const refusal = await caughtBy(() =>
        world.links.link(finance(), award, link(REL.sponsored)),
      );
      expect(code(refusal)).toBe(ErrorCode.FINANCE_RESOURCE_NOT_FOUND);
      expect(message(refusal)).toBe(message(unknown));
    }
    const other = await caughtBy(() =>
      world.links.link(
        principal({
          operationId: 'aid.award.sponsor_link',
          actorId: PREPARER,
          organizationId: OTHER_SCHOOL,
        }),
        AWARD_TWO.unlinked,
        link(REL.sponsorB),
      ),
    );
    expect(code(other)).toBe(ErrorCode.FINANCE_RESOURCE_NOT_FOUND);
    expect(world.writes).toEqual([]);
    expect(world.audits).toEqual([]);
  });

  it(`${REQ} sponsor link: a decision that carries no award cannot be linked`, async () => {
    const world = sponsorWorld();
    // The default world already links this award; remove it so the outcome
    // check, not the unique key, is what refuses.
    world.sponsorships.splice(
      0,
      world.sponsorships.length,
      ...world.sponsorships.filter((l) => l.award_id !== AWARD.declined),
    );
    const refusal = await caughtBy(() =>
      world.links.link(finance(), AWARD.declined, link(REL.declined)),
    );
    expect(code(refusal)).toBe(ErrorCode.FINANCE_STATE_INVALID);
    expect(world.writes).toEqual([]);
  });

  it(`${REQ} sponsor link: the write is exactly-once under replay: the same intent returns the same row, a changed body is refused, and a second intent for the same pair is refused`, async () => {
    const world = sponsorWorld({ twoSponsors: true });
    const first = await world.links.link(
      finance(),
      AWARD_TWO.unlinked,
      link(REL.sponsorB),
    );
    const replay = await world.links.link(
      finance(),
      AWARD_TWO.unlinked,
      link(REL.sponsorB),
    );
    expect(replay).toEqual({ ...first, replayed: true });
    const reused = await caughtBy(() =>
      world.links.link(finance(), AWARD_TWO.unlinked, link(REL.sponsored)),
    );
    expect(code(reused)).toBe(ErrorCode.FINANCE_INTENT_REUSED);
    const again = await caughtBy(() =>
      world.links.link(
        finance(),
        AWARD_TWO.unlinked,
        link(REL.sponsorB, NEW_INTENT_2),
      ),
    );
    expect(code(again)).toBe(ErrorCode.FINANCE_STATE_INVALID);
    const rows = world.sponsorships.filter(
      (l) => l.award_id === AWARD_TWO.unlinked,
    );
    expect(rows).toHaveLength(1);
    expect(world.audits).toHaveLength(1);
  });

  it(`${REQ} sponsor link: two concurrent first writes leave exactly one row and one audit fact, the loser replays or is refused`, async () => {
    const same = sponsorWorld({ twoSponsors: true });
    const results = await Promise.all([
      same.links.link(finance(), AWARD_TWO.unlinked, link(REL.sponsorB)),
      same.links.link(finance(), AWARD_TWO.unlinked, link(REL.sponsorB)),
    ]);
    expect(results.map((r) => r.replayed).sort()).toEqual([false, true]);
    expect(results[0].id).toBe(results[1].id);
    expect(
      same.sponsorships.filter((l) => l.award_id === AWARD_TWO.unlinked),
    ).toHaveLength(1);
    expect(same.audits).toHaveLength(1);

    const other = sponsorWorld({ twoSponsors: true });
    const settled = await Promise.allSettled([
      other.links.link(
        finance(),
        AWARD_TWO.unlinked,
        link(REL.sponsorB, NEW_INTENT),
      ),
      other.links.link(
        finance(),
        AWARD_TWO.unlinked,
        link(REL.sponsorB, NEW_INTENT_2),
      ),
    ]);
    expect(settled.map((r) => r.status).sort()).toEqual([
      'fulfilled',
      'rejected',
    ]);
    const lost = settled.find(
      (r) => r.status === 'rejected',
    ) as PromiseRejectedResult;
    expect(code(lost.reason)).toBe(ErrorCode.FINANCE_STATE_INVALID);
    expect(
      other.sponsorships.filter((l) => l.award_id === AWARD_TWO.unlinked),
    ).toHaveLength(1);
    // The loser's audit fact rolled back with its transaction.
    expect(other.audits).toHaveLength(1);
  });

  it(`${REQ} sponsor link: linking changes no amount, no credit, no balance and no ledger row`, async () => {
    const world = sponsorWorld({ twoSponsors: true });
    const before = moneyOf(world);
    await world.links.link(finance(), AWARD_TWO.unlinked, link(REL.sponsorB));
    await caughtBy(() =>
      world.links.link(
        finance(),
        AWARD_TWO.unlinked,
        link(REL.declined, NEW_INTENT_3),
      ),
    );
    expect(moneyOf(world)).toBe(before);
    // Only the link row and its audit fact are written: a write to a credit,
    // an invoice or a ledger table would have been recorded and refused.
    expect(new Set(world.writes)).toEqual(
      new Set(['aid_award_sponsorships', 'audit_logs']),
    );
    await world.service.list(sponsor(SPONSOR_B), query());
    expect(moneyOf(world)).toBe(before);
  });

  const decision = (over: Record<string, unknown> = {}) =>
    ({
      intent_id: NEW_INTENT,
      application_id: 'app-undecided',
      outcome: 'award',
      award: '500.00',
      reason: 'The household qualifies under the published policy',
      notice_ref: 'notice-1',
      ...over,
    }) as FinanceAdjustmentsAidDecisionDto;
  const decider = () => finance('aid.decision.record');

  it(`${REQ} sponsor link: an award decision that names a sponsor relationship writes the link in the decision's own transaction`, async () => {
    const world = sponsorWorld();
    const made = await world.awards.decide(
      decider(),
      decision({ sponsor_relationship_id: REL.sponsored }),
    );
    expect(made).toMatchObject({ record: 'decision', state: 'award' });
    const created = world.decisions.find((d) => d.id === made.id)!;
    expect(world.sponsorships.filter((l) => l.award_id === created.id)).toEqual(
      [
        expect.objectContaining({
          sponsor_relationship_id: REL.sponsored,
          tenant_id: TENANT,
          organization_id: SCHOOL,
          created_by: PREPARER,
        }),
      ],
    );
    expect(world.audits.map((a) => a.action)).toEqual([
      'aid.decision.recorded',
      'aid.award.sponsorship_linked',
    ]);
    expect(new Set(world.writes)).toEqual(
      new Set(['aid_decisions', 'aid_award_sponsorships', 'audit_logs']),
    );
    // A replay of the decision replays the one link too.
    await world.awards.decide(
      decider(),
      decision({ sponsor_relationship_id: REL.sponsored }),
    );
    expect(
      world.sponsorships.filter((l) => l.award_id === created.id),
    ).toHaveLength(1);
  });

  it(`${REQ} sponsor link: an award decision without a sponsor relationship writes no link, so no sponsor reads it`, async () => {
    const world = sponsorWorld();
    const made = await world.awards.decide(decider(), decision());
    expect(world.sponsorships.filter((l) => l.award_id === made.id)).toEqual(
      [],
    );
    expect(new Set(world.writes)).toEqual(
      new Set(['aid_decisions', 'audit_logs']),
    );
  });

  it(`${REQ} sponsor link: a decision naming a relationship that is not a live sponsor relationship of its learner, or naming one on a decline, is not recorded at all`, async () => {
    const world = sponsorWorld();
    for (const relationship of [
      REL.declined,
      REL.siblingSchool,
      REL.otherTenant,
      REL.ended,
      uuid(995),
    ]) {
      const refusal = await caughtBy(() =>
        world.awards.decide(
          decider(),
          decision({ sponsor_relationship_id: relationship }),
        ),
      );
      expect(code(refusal)).toBe(ErrorCode.FINANCE_RESOURCE_NOT_FOUND);
    }
    const decline = await caughtBy(() =>
      world.awards.decide(
        decider(),
        decision({
          outcome: 'decline',
          award: '0.00',
          sponsor_relationship_id: REL.sponsored,
        }),
      ),
    );
    expect(code(decline)).toBe(ErrorCode.FINANCE_STATE_INVALID);
    // The decision rolled back with the failed link: one award, one decision.
    expect(
      world.decisions.filter((d) => d.application_id === 'app-undecided'),
    ).toEqual([]);
    expect(world.sponsorships.filter((l) => l.created_by === PREPARER)).toEqual(
      [],
    );
    expect(world.audits).toEqual([]);
  });

  it(`${REQ} sponsor link: the DTOs take an optional validated sponsor relationship id and refuse anything else`, async () => {
    const errors = (type: new () => object, input: Record<string, unknown>) =>
      validate(plainToInstance(type, input), {
        whitelist: true,
        forbidNonWhitelisted: true,
      }).then((list) => list.length);
    const base = {
      intent_id: NEW_INTENT,
      application_id: uuid(1),
      outcome: 'award',
      award: '5.00',
      reason: 'A sufficiently long reason',
      notice_ref: 'notice-1',
    };
    expect(await errors(FinanceAdjustmentsAidDecisionDto, base)).toBe(0);
    expect(
      await errors(FinanceAdjustmentsAidDecisionDto, {
        ...base,
        sponsor_relationship_id: 'c0000000-0000-4000-8000-000000000001',
      }),
    ).toBe(0);
    expect(
      await errors(FinanceAdjustmentsAidDecisionDto, {
        ...base,
        sponsor_relationship_id: 'x',
      }),
    ).toBeGreaterThan(0);
    const linkBody = {
      intent_id: NEW_INTENT,
      sponsor_relationship_id: REL.sponsored,
    };
    expect(await errors(FinanceAdjustmentsAidSponsorLinkDto, linkBody)).toBe(0);
    for (const bad of [
      { intent_id: NEW_INTENT },
      { sponsor_relationship_id: REL.sponsored },
      { ...linkBody, sponsor_relationship_id: 'x' },
      { ...linkBody, tenant_id: uuid(1) },
      { ...linkBody, student_id: uuid(1) },
      { ...linkBody, award_id: uuid(1) },
    ]) {
      expect(
        await errors(FinanceAdjustmentsAidSponsorLinkDto, bad),
      ).toBeGreaterThan(0);
    }
  });

  it(`${REQ} sponsor link: the operation is catalogued, dark and deny-by-default, answers the single disabled response and delegates its server principal`, async () => {
    const operation = findFinanceAdjustmentsOperation('aid.award.sponsor_link');
    expect(operation).toMatchObject({
      row: 'BP-AID-CREDIT-001',
      method: 'POST',
      path: '/aid/decisions/:id/sponsorships',
      capability: 'aid.decision.record',
      idempotency: 'ZERO_OR_ONE',
      release: 'DISABLED',
    });
    expect(isFinanceAdjustmentsOperationAdmitted(operation!, true)).toBe(false);
    expect(
      FINANCE_ADJUSTMENTS_LIST_A['aid.award.sponsor_link'],
    ).toBeUndefined();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const guard = new FinanceAdjustmentsAdmissionGuard(
      new Reflector(),
      {} as never,
    );
    await expect(
      guard.canActivate({
        getHandler: () => AidAwardSponsorshipsController.prototype.link,
        switchToHttp: () => ({ getRequest: () => ({}) }),
      } as never),
    ).rejects.toMatchObject({ code: ErrorCode.RELEASE_OPERATION_DISABLED });
    const service = { link: jest.fn(() => 'linked') };
    const controller = new AidAwardSponsorshipsController(service as never);
    const p = finance();
    const dto = link(REL.sponsored);
    expect(controller.link(p, AWARD.sponsored, dto as never)).toBe('linked');
    expect(service.link).toHaveBeenCalledWith(p, AWARD.sponsored, dto);
  });
});
