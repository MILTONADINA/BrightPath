import { Logger } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { FINANCE_ADJUSTMENTS_LIST_A } from '../../auth/role-grants/role-grant-module-adapters';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { AidAwardSponsorshipsController } from '../aid-award-sponsorships.controller';
import { FinanceAdjustmentsIntentOnlyDto } from '../dto/finance-adjustments-policy.dto';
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
 * FR-016 (BP-AID-CREDIT-001): a wrong sponsor link can be revoked. The
 * revocation is one appended aid_award_sponsorship_revocations row per link
 * (like the referral revocation), never an update or delete of the link; every
 * sponsor read excludes a revoked link at the next request. No role holds the
 * capability today (the grant table is empty), so the operation is dark.
 */
const REQ =
  'BP-AID-CREDIT-001 BP-AID-CREDIT-AC-001 BP-BLUEPRINT-0273-R01-AC-001 FR-016 US-18.7';

const OP = 'aid.award.sponsor_link_revoke';
const sponsor = (actorId = SPONSOR) =>
  principal({ operationId: 'aid.credit.sponsor_read', actorId });
const finance = (over: Record<string, string> = {}) =>
  principal({ operationId: OP, actorId: PREPARER, ...over });
const body = (intent = NEW_INTENT) => ({ intent_id: intent });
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
const linkOf = (world: World, award: string, relationship: string) =>
  world.sponsorships.find(
    (l) => l.award_id === award && l.sponsor_relationship_id === relationship,
  )!.id as string;

describe('FR-016 a wrong sponsor link can be revoked', () => {
  it(`${REQ} link revocation: revoking a link ends that sponsor's read of that award at the next request and leaves the other sponsor's link alone`, async () => {
    const world = sponsorWorld({ twoSponsors: true });
    const before = await world.service.list(sponsor(), query({ limit: 100 }));
    expect(awardsOf(before)).toContain(AWARD_TWO.shared);
    const other = await world.service.list(
      sponsor(SPONSOR_B),
      query({ limit: 100 }),
    );
    const made = await world.links.revoke(
      finance(),
      linkOf(world, AWARD_TWO.shared, REL.sponsored),
      body(),
    );
    expect(made).toMatchObject({
      record: 'sponsorship',
      state: 'revoked',
      replayed: false,
    });
    const after = await world.service.list(sponsor(), query({ limit: 100 }));
    expect(awardsOf(after)).not.toContain(AWARD_TWO.shared);
    expect(awardsOf(after)).toEqual(
      awardsOf(before).filter((a) => a !== AWARD_TWO.shared),
    );
    // The sponsor named on the same award by another link still reads it.
    expect(
      awardsOf(
        await world.service.list(sponsor(SPONSOR_B), query({ limit: 100 })),
      ),
    ).toEqual(awardsOf(other));
    // A named, revoked award is refused exactly like an unknown one.
    const unknown = await caughtBy(() =>
      world.service.list(sponsor(), query({ award_id: uuid(998) })),
    );
    const revoked = await caughtBy(() =>
      world.service.list(sponsor(), query({ award_id: AWARD_TWO.shared })),
    );
    expect(code(revoked)).toBe(ErrorCode.FINANCE_RESOURCE_NOT_FOUND);
    expect(message(revoked)).toBe(message(unknown));
  });

  it(`${REQ} link revocation: the fact is appended once with its scope, actor and intent, audited, and the link and every amount are untouched`, async () => {
    const world = sponsorWorld({ twoSponsors: true });
    const linkId = linkOf(world, AWARD.sponsored, REL.sponsored);
    const links = JSON.stringify(world.sponsorships);
    const money = JSON.stringify(
      [world.credits, world.decisions.map((d) => [d.id, d.award_minor])],
      (_k, v: unknown) => (typeof v === 'bigint' ? v.toString() : v),
    );
    const made = await world.links.revoke(finance(), linkId, body());
    expect(world.revocations).toEqual([
      expect.objectContaining({
        tenant_id: TENANT,
        organization_id: SCHOOL,
        sponsorship_id: linkId,
        revoked_by: PREPARER,
        intent_id: NEW_INTENT,
      }),
    ]);
    expect(made.id).toBe(linkId);
    expect(JSON.stringify(world.sponsorships)).toBe(links);
    expect(
      JSON.stringify(
        [world.credits, world.decisions.map((d) => [d.id, d.award_minor])],
        (_k, v: unknown) => (typeof v === 'bigint' ? v.toString() : v),
      ),
    ).toBe(money);
    expect(world.writes).toEqual([
      'aid_award_sponsorship_revocations',
      'audit_logs',
    ]);
    expect(world.audits).toEqual([
      expect.objectContaining({
        action: 'aid.award.sponsorship_revoked',
        resource_type: 'aid_award_sponsorship',
        resource_id: linkId,
        tenant_id: TENANT,
        user_id: PREPARER,
      }),
    ]);
  });

  it(`${REQ} link revocation: a second revocation of the same link is the typed refusal, a replay returns the first answer, a changed body is a reused intent`, async () => {
    const world = sponsorWorld({ twoSponsors: true });
    const linkId = linkOf(world, AWARD.sponsored, REL.sponsored);
    const first = await world.links.revoke(finance(), linkId, body());
    const replay = await world.links.revoke(finance(), linkId, body());
    expect(replay).toEqual({ ...first, replayed: true });
    const second = await caughtBy(() =>
      world.links.revoke(finance(), linkId, body(NEW_INTENT_2)),
    );
    expect(code(second)).toBe(ErrorCode.FINANCE_STATE_INVALID);
    expect(message(second)).toBe('This sponsor link is already revoked');
    const otherLink = linkOf(world, AWARD_TWO.rival, REL.sponsorB);
    const reused = await caughtBy(() =>
      world.links.revoke(finance(), otherLink, body()),
    );
    expect(code(reused)).toBe(ErrorCode.FINANCE_INTENT_REUSED);
    expect(world.revocations).toHaveLength(1);
    expect(world.audits).toHaveLength(1);
  });

  it(`${REQ} link revocation: an unknown link, another school's or tenant's link answers the unknown answer and nothing is written`, async () => {
    const world = sponsorWorld({ twoSponsors: true });
    const unknown = await caughtBy(() =>
      world.links.revoke(finance(), uuid(997), body()),
    );
    expect(code(unknown)).toBe(ErrorCode.FINANCE_RESOURCE_NOT_FOUND);
    const foreign = world.sponsorships.filter(
      (l) => l.organization_id !== SCHOOL || l.tenant_id !== TENANT,
    );
    expect(foreign.length).toBeGreaterThan(0);
    for (const row of foreign) {
      const refusal = await caughtBy(() =>
        world.links.revoke(finance(), row.id as string, body()),
      );
      expect(code(refusal)).toBe(ErrorCode.FINANCE_RESOURCE_NOT_FOUND);
      expect(message(refusal)).toBe(message(unknown));
    }
    const sameSchoolLink = linkOf(world, AWARD.sponsored, REL.sponsored);
    const otherSchool = await caughtBy(() =>
      world.links.revoke(
        finance({ organizationId: OTHER_SCHOOL }),
        sameSchoolLink,
        body(),
      ),
    );
    expect(code(otherSchool)).toBe(ErrorCode.FINANCE_RESOURCE_NOT_FOUND);
    expect(world.writes).toEqual([]);
    expect(world.audits).toEqual([]);
  });

  it(`${REQ} link revocation: a failed audit write rolls the revocation back, so the read is not ended unaudited`, async () => {
    const world = sponsorWorld({ twoSponsors: true, failAudit: true });
    const linkId = linkOf(world, AWARD.sponsored, REL.sponsored);
    await expect(world.links.revoke(finance(), linkId, body())).rejects.toThrow(
      'audit down',
    );
    expect(world.revocations).toEqual([]);
  });

  it(`${REQ} link revocation: the body is the intent id only`, async () => {
    const errors = async (input: object) =>
      (
        await validate(
          plainToInstance(FinanceAdjustmentsIntentOnlyDto, input),
          {
            whitelist: true,
            forbidNonWhitelisted: true,
          },
        )
      ).length;
    expect(await errors(body())).toBe(0);
    expect(await errors({})).toBeGreaterThan(0);
    expect(await errors({ ...body(), tenant_id: uuid(1) })).toBeGreaterThan(0);
    expect(
      await errors({ ...body(), sponsorship_id: uuid(1) }),
    ).toBeGreaterThan(0);
  });

  it(`${REQ} link revocation: the operation is catalogued, dark and deny-by-default, answers the single disabled response and delegates its server principal`, async () => {
    const operation = findFinanceAdjustmentsOperation(OP);
    expect(operation).toMatchObject({
      row: 'BP-AID-CREDIT-001',
      method: 'POST',
      path: '/aid/sponsorships/:id/revoke',
      capability: 'aid.decision.record',
      idempotency: 'ZERO_OR_ONE',
      release: 'DISABLED',
    });
    expect(isFinanceAdjustmentsOperationAdmitted(operation!, true)).toBe(false);
    expect(FINANCE_ADJUSTMENTS_LIST_A[OP]).toBeUndefined();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const guard = new FinanceAdjustmentsAdmissionGuard(
      new Reflector(),
      {} as never,
    );
    await expect(
      guard.canActivate({
        getHandler: () => AidAwardSponsorshipsController.prototype.revoke,
        switchToHttp: () => ({ getRequest: () => ({}) }),
      } as never),
    ).rejects.toMatchObject({ code: ErrorCode.RELEASE_OPERATION_DISABLED });
    const service = { revoke: jest.fn(() => 'revoked') };
    const controller = new AidAwardSponsorshipsController(service as never);
    const p = finance();
    const dto = body();
    expect(controller.revoke(p, uuid(801), dto as never)).toBe('revoked');
    expect(service.revoke).toHaveBeenCalledWith(p, uuid(801), dto);
  });
});
