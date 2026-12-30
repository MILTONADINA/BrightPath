import { NotFoundException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import {
  captureDenials,
  codeOf,
  COORDINATOR,
  detailsOf,
  evidenceRecord,
  expectTenantAndSchoolScoped,
  FOREIGN_SCOPE,
  PAST,
  PLACEMENT,
  SCOPE,
  services,
  TENANT,
  world,
  World,
} from './tvet-placement-adversarial.spec-helper';

/**
 * US-92.3 (BP-BLUEPRINT-0619-001 / BP-BLUEPRINT-0619-AC-001): begin a placement
 * only after revalidating authority. Independent test: revoke the site
 * approval, then reach the planned start: the start is refused, the placement
 * shows under review and no start effect exists. A valid start is one
 * immutable transition bound to the approved plan's exact obligations, with
 * no three-to-six-month default. Real TvetAttachmentsService, mocked Prisma.
 */
const caller = { organizationScope: SCOPE };
const start = (intent = 'intent-us923-start-01') => ({ intent_id: intent });
const approvedWorld = () =>
  world({
    status: 'approved',
    placementVersion: 2,
    started: false,
    approved: true,
  });

/** The site's safeguarding approval is revoked: its newest version has lapsed. */
function revokeSiteApproval(w: World): void {
  w.state.evidence.push(
    evidenceRecord('site', 'safeguarding', {
      version: 2,
      valid_from: new Date('2020-01-01T00:00:00.000Z'),
      valid_until: PAST,
    }),
  );
}

/** Authority restored: a fresh, current safeguarding version. */
function restoreSiteApproval(w: World): void {
  w.state.evidence.push(evidenceRecord('site', 'safeguarding', { version: 3 }));
}

describe('US-92.3 begin a placement only after revalidating authority (BP-BLUEPRINT-0619-AC-001)', () => {
  let denials: ReturnType<typeof captureDenials>;
  beforeEach(() => {
    denials = captureDenials();
  });
  afterEach(() => {
    denials.restore();
    jest.useRealTimers();
  });

  it('independent test: a start after the site approval was revoked is refused, shows under review and has no start effect', async () => {
    const w = approvedWorld();
    revokeSiteApproval(w);
    // The planned start date arrives; the clock is not what decides.
    jest.useFakeTimers({
      now: w.state.placement.start_date as Date,
      doNotFake: [
        'nextTick',
        'queueMicrotask',
        'setImmediate',
        'setTimeout',
        'setInterval',
      ],
    });
    const { attachments } = services(w);

    const details = await detailsOf(
      attachments.startAttachment(
        PLACEMENT,
        TENANT,
        COORDINATOR,
        start(),
        caller,
      ),
    );

    expect(details.gaps).toEqual([
      expect.objectContaining({
        subject_kind: 'site',
        evidence_class: 'safeguarding',
        reason: 'expired',
      }),
    ]);
    expect(w.state.starts).toEqual([]);
    expect(w.prisma.placement_starts.create).not.toHaveBeenCalled();
    expect(w.state.placement).toMatchObject({
      status: 'approved',
      placement_version: 2,
      under_review: true,
    });
    expect(w.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceType: 'industry_attachment',
        changes: expect.objectContaining({
          transition: 'start_refused',
          reason: 'authority_lost',
        }),
      }),
    );
    expect(denials.lines()).toContain(
      `placement authority denied operation=placement.start code=${ErrorCode.PLACEMENT_EVIDENCE_MISSING}`,
    );
    expectTenantAndSchoolScoped(w);
  });

  it('after authority is revalidated the start is one immutable transition bound to the exact approved obligations', async () => {
    const w = approvedWorld();
    revokeSiteApproval(w);
    const { attachments } = services(w);
    await expect(
      attachments.startAttachment(
        PLACEMENT,
        TENANT,
        COORDINATOR,
        start('intent-refused'),
        caller,
      ),
    ).rejects.toMatchObject({
      code: ErrorCode.PLACEMENT_EVIDENCE_MISSING,
    });

    restoreSiteApproval(w);
    const row = await attachments.startAttachment(
      PLACEMENT,
      TENANT,
      COORDINATOR,
      start(),
      caller,
    );

    expect(row).toMatchObject({
      tenant_id: TENANT,
      placement_id: PLACEMENT,
      approval_id: 'approval-seed',
      obligations_id: 'ob-1',
      obligations_version: 1,
      duration_days: 42,
      attendance_min_percent: 85,
      log_frequency_days: 7,
      min_evidence_items: 2,
      evidence_obligations: ['supervisor sign-off each fortnight'],
      started_by: COORDINATOR,
    });
    expect(w.state.placement).toMatchObject({
      status: 'ongoing',
      under_review: false,
      placement_version: 3,
    });
    expect(w.audit.logAwait).toHaveBeenCalledWith(
      expect.objectContaining({
        changes: expect.objectContaining({
          transition: 'start',
          obligations_version: 1,
        }),
      }),
      expect.objectContaining({ tx: expect.anything() }),
    );
    expectTenantAndSchoolScoped(w);
  });

  it('a retried start returns the stored transition and creates no second one', async () => {
    const w = approvedWorld();
    const { attachments } = services(w);
    const first = await attachments.startAttachment(
      PLACEMENT,
      TENANT,
      COORDINATOR,
      start(),
      caller,
    );
    const again = await attachments.startAttachment(
      PLACEMENT,
      TENANT,
      COORDINATOR,
      start(),
      caller,
    );
    expect(again.id).toBe(first.id);
    expect(w.state.starts).toHaveLength(1);
    expect(w.state.placement.placement_version).toBe(3);
  });

  it.each([1, 42, 365])(
    'a plan duration of %i days is recorded verbatim: no three-to-six-month default, cap or fallback',
    async (days) => {
      const w = approvedWorld();
      w.state.obligations[0].duration_days = days;
      const { attachments } = services(w);
      const row = await attachments.startAttachment(
        PLACEMENT,
        TENANT,
        COORDINATOR,
        start(),
        caller,
      );
      expect(row.duration_days).toBe(days);
    },
  );

  it('a plan with no published obligations cannot start and no default supplies one', async () => {
    const w = approvedWorld();
    w.state.obligations = [];
    const { attachments } = services(w);
    expect(
      await codeOf(
        attachments.startAttachment(
          PLACEMENT,
          TENANT,
          COORDINATOR,
          start(),
          caller,
        ),
      ),
    ).toBe(ErrorCode.PLACEMENT_PLAN_UNCONFIGURED);
    expect(w.state.starts).toEqual([]);
    expect(w.state.placement.status).toBe('approved');
  });

  it('an approved status without a recorded approval decision cannot start', async () => {
    const w = approvedWorld();
    w.state.approvals = [];
    const { attachments } = services(w);
    expect(
      await codeOf(
        attachments.startAttachment(
          PLACEMENT,
          TENANT,
          COORDINATOR,
          start(),
          caller,
        ),
      ),
    ).toBe(ErrorCode.PLACEMENT_EVIDENCE_MISSING);
    expect(w.state.starts).toEqual([]);
  });

  it('a coordinator of another school cannot start the placement', async () => {
    const w = approvedWorld();
    const { attachments } = services(w);
    await expect(
      attachments.startAttachment(PLACEMENT, TENANT, COORDINATOR, start(), {
        organizationScope: FOREIGN_SCOPE,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(w.state.starts).toEqual([]);
    expect(w.state.placement.status).toBe('approved');
  });
});
