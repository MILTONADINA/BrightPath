import { ConflictException, NotFoundException } from '@nestjs/common';
import { ErrorCode } from '../common/errors/error-codes';
import {
  APPROVER,
  captureDenials,
  codeOf,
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
import { PLACEMENT_EVIDENCE_CLASSES } from './tvet-placement-evidence.helper';

/**
 * US-92.1 (BP-BLUEPRINT-0617-001 / BP-BLUEPRINT-0617-AC-001): approve sites and
 * plans only against current evidence. Independent test: a placement whose
 * site has no current insurance and whose plan lacks emergency contacts is
 * blocked at approval AND at start, each missing item is listed with its
 * owner, and a programme that requires no attachment never creates the
 * requirement. Runs the real TvetAttachmentsService against the placement
 * world; every assertion is tenant and leaf-school scoped.
 */
const caller = { organizationScope: SCOPE };
const approve = (intent = 'intent-us921-approve-01') => ({
  intent_id: intent,
  base_version: 1,
  reason: 'Site and plan evidence reviewed',
});
const start = { intent_id: 'intent-us921-start-01' };

/** Site insurance lapsed (its owner is named), plan emergency contacts never recorded. */
function withInsuranceAndContactsGap(w: World): void {
  w.state.evidence = w.state.evidence
    .filter(
      (r) =>
        !(
          r.subject_kind === 'plan' &&
          r.evidence_class === 'complaints_and_emergency_contacts'
        ),
    )
    .map((r) =>
      r.subject_kind === 'site' && r.evidence_class === 'insurance'
        ? evidenceRecord('site', 'insurance', {
            version: 2,
            owner_user_id: null,
            owner_role: 'site_insurance_officer',
            valid_from: new Date('2020-01-01T00:00:00.000Z'),
            valid_until: PAST,
          })
        : r,
    );
}

const EXPECTED_GAPS = [
  {
    subject_kind: 'site',
    evidence_class: 'insurance',
    reason: 'expired',
    owner_user_id: null,
    owner_role: 'site_insurance_officer',
  },
  {
    subject_kind: 'plan',
    evidence_class: 'complaints_and_emergency_contacts',
    reason: 'missing',
    owner_user_id: null,
    owner_role: null,
  },
];

describe('US-92.1 approve sites and plans only against current evidence (BP-BLUEPRINT-0617-AC-001)', () => {
  let denials: ReturnType<typeof captureDenials>;
  beforeEach(() => {
    denials = captureDenials();
  });
  afterEach(() => denials.restore());

  it('independent test: approval is blocked naming each missing class and its owner, and nothing is written', async () => {
    const w = world({ status: 'pending', placementVersion: 1, started: false });
    withInsuranceAndContactsGap(w);
    const { attachments } = services(w);

    const approval = attachments.approveAttachment(
      PLACEMENT,
      TENANT,
      APPROVER,
      approve(),
      caller,
    );
    expect(await codeOf(approval)).toBe(ErrorCode.PLACEMENT_EVIDENCE_MISSING);
    const details = await detailsOf(
      attachments.approveAttachment(
        PLACEMENT,
        TENANT,
        APPROVER,
        approve(),
        caller,
      ),
    );
    expect(details.gaps).toEqual(EXPECTED_GAPS);

    expect(w.state.placement.status).toBe('pending');
    expect(w.state.placement.placement_version).toBe(1);
    expect(w.state.approvals).toEqual([]);
    expect(w.audit.logAwait).not.toHaveBeenCalled();
    expect(denials.lines()).toContain(
      `placement authority denied operation=placement.approve code=${ErrorCode.PLACEMENT_EVIDENCE_MISSING}`,
    );
    expectTenantAndSchoolScoped(w);
  });

  it('independent test: the unapproved placement cannot start and no start effect exists', async () => {
    const w = world({ status: 'pending', placementVersion: 1, started: false });
    withInsuranceAndContactsGap(w);
    const { attachments } = services(w);

    await expect(
      attachments.approveAttachment(
        PLACEMENT,
        TENANT,
        APPROVER,
        approve(),
        caller,
      ),
    ).rejects.toMatchObject({ code: ErrorCode.PLACEMENT_EVIDENCE_MISSING });
    await expect(
      attachments.startAttachment(PLACEMENT, TENANT, APPROVER, start, caller),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(w.state.starts).toEqual([]);
    expect(w.state.placement.status).toBe('pending');
    expect(w.prisma.placement_starts.create).not.toHaveBeenCalled();
    expectTenantAndSchoolScoped(w);
  });

  it('independent test: an approved placement whose evidence lapsed is refused at start with the same gaps and is put under review', async () => {
    const w = world({
      status: 'approved',
      placementVersion: 2,
      started: false,
      approved: true,
    });
    withInsuranceAndContactsGap(w);
    const { attachments } = services(w);

    const details = await detailsOf(
      attachments.startAttachment(PLACEMENT, TENANT, APPROVER, start, caller),
    );
    expect(details.gaps).toEqual(EXPECTED_GAPS);
    expect(w.state.starts).toEqual([]);
    expect(w.state.placement).toMatchObject({
      status: 'approved',
      placement_version: 2,
      under_review: true,
    });
    expect(denials.lines()).toContain(
      `placement authority denied operation=placement.start code=${ErrorCode.PLACEMENT_EVIDENCE_MISSING}`,
    );
    expectTenantAndSchoolScoped(w);
  });

  it.each(PLACEMENT_EVIDENCE_CLASSES)(
    'omitting only the plan control %s blocks approval on its own and names it',
    async (cls) => {
      const w = world({
        status: 'pending',
        placementVersion: 1,
        started: false,
      });
      w.state.evidence = w.state.evidence.filter(
        (r) => !(r.subject_kind === 'plan' && r.evidence_class === cls),
      );
      const { attachments } = services(w);
      const details = await detailsOf(
        attachments.approveAttachment(
          PLACEMENT,
          TENANT,
          APPROVER,
          approve(),
          caller,
        ),
      );
      expect(details.gaps).toEqual([
        expect.objectContaining({
          subject_kind: 'plan',
          evidence_class: cls,
          reason: 'missing',
        }),
      ]);
      expect(w.state.placement.status).toBe('pending');
    },
  );

  it.each(PLACEMENT_EVIDENCE_CLASSES)(
    'omitting only the site control %s blocks approval on its own and names it',
    async (cls) => {
      const w = world({
        status: 'pending',
        placementVersion: 1,
        started: false,
      });
      w.state.evidence = w.state.evidence.filter(
        (r) => !(r.subject_kind === 'site' && r.evidence_class === cls),
      );
      const { attachments } = services(w);
      const details = await detailsOf(
        attachments.approveAttachment(
          PLACEMENT,
          TENANT,
          APPROVER,
          approve(),
          caller,
        ),
      );
      expect(details.gaps).toEqual([
        expect.objectContaining({
          subject_kind: 'site',
          evidence_class: cls,
          reason: 'missing',
        }),
      ]);
    },
  );

  it('a programme version that requires no attachment never creates the evidence requirement', async () => {
    const w = world({
      status: 'pending',
      placementVersion: 1,
      started: false,
      placementRequired: false,
    });
    w.state.evidence = [];
    const { attachments } = services(w);

    const res = await attachments.approveAttachment(
      PLACEMENT,
      TENANT,
      APPROVER,
      approve(),
      caller,
    );

    expect(res.approval).toMatchObject({
      evidence_versions: {},
      base_version: 1,
      actor_id: APPROVER,
    });
    expect(w.prisma.placement_evidence_records.findMany).not.toHaveBeenCalled();
    expect(w.state.placement.status).toBe('approved');
    expectTenantAndSchoolScoped(w);
  });

  it('a caller of another school cannot see, approve or start the placement', async () => {
    const w = world({ status: 'pending', placementVersion: 1, started: false });
    const { attachments } = services(w);
    const foreign = { organizationScope: FOREIGN_SCOPE };

    await expect(
      attachments.approveAttachment(
        PLACEMENT,
        TENANT,
        APPROVER,
        approve(),
        foreign,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      attachments.startAttachment(PLACEMENT, TENANT, APPROVER, start, foreign),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(w.state.approvals).toEqual([]);
    expect(w.state.placement.status).toBe('pending');
  });

  it('a caller of another tenant reads nothing', async () => {
    const w = world({ status: 'pending', placementVersion: 1, started: false });
    const { attachments } = services(w);
    await expect(
      attachments.approveAttachment(
        PLACEMENT,
        'tenant-b',
        APPROVER,
        approve(),
        caller,
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(w.state.approvals).toEqual([]);
  });
});
