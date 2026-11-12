import { NotFoundException } from '@nestjs/common';
import { TvetPlacementCapability } from '../common/capabilities/tvet-placement.capabilities';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import {
  DenyAllPlacementGrantSource,
  PlacementGrantSource,
} from './tvet-placement-capability.guard';
import { readPlacementEvidenceGaps } from './tvet-placement-evidence-read.helper';
import {
  gateApprovalEvidence,
  PLACEMENT_EVIDENCE_CLASSES,
  PlacementEvidenceClass,
} from './tvet-placement-evidence.helper';

/**
 * feature-92 FR-002 / US-92.1 (BP-BLUEPRINT-0617-AC-001): the evidence-gap
 * read names every missing or expired site and plan evidence class with its
 * owner, using the same evaluator approval and start use, under tenant and
 * leaf-school predicates and a deny-by-default capability.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL = '22222222-2222-4222-8222-222222222222';
const PLACEMENT = '33333333-3333-4333-8333-333333333333';
const SITE = '44444444-4444-4444-8444-444444444444';
const ACTOR = '55555555-5555-4555-8555-555555555555';
const OWNER = '66666666-6666-4666-8666-666666666666';
const NOW = new Date('2026-11-12T10:00:00.000Z');
const FUTURE = new Date('2099-01-01T00:00:00.000Z');
const PAST = new Date('2020-01-01T00:00:00.000Z');
const SCOPE = { tenantWide: false, organizationIds: [SCHOOL] };

type Rec = {
  subject_kind: 'site' | 'plan';
  subject_id: string;
  evidence_class: PlacementEvidenceClass;
  version: number;
  owner_user_id: string | null;
  owner_role: string | null;
  valid_from: Date;
  valid_until: Date;
};

const rec = (
  kind: 'site' | 'plan',
  cls: PlacementEvidenceClass,
  overrides: Partial<Rec> = {},
): Rec => ({
  subject_kind: kind,
  subject_id: kind === 'site' ? SITE : PLACEMENT,
  evidence_class: cls,
  version: 1,
  owner_user_id: OWNER,
  owner_role: 'site_safety_officer',
  valid_from: PAST,
  valid_until: FUTURE,
  ...overrides,
});

const allCurrent = (): Rec[] => [
  ...PLACEMENT_EVIDENCE_CLASSES.map((c) => rec('site', c)),
  ...PLACEMENT_EVIDENCE_CLASSES.map((c) => rec('plan', c)),
];

class GrantOnly extends PlacementGrantSource {
  constructor(private readonly caps: TvetPlacementCapability[]) {
    super();
  }
  granted() {
    return Promise.resolve(this.caps);
  }
}
const readGrant = new GrantOnly(['placement.evidence.read']);

type Where = {
  tenant_id?: string;
  subject_kind?: string;
  subject_id?: string;
  OR?: { subject_kind: string; subject_id: string }[];
};

/** In-memory evidence store honouring the subject predicates, latest version first. */
function harness(
  records: Rec[],
  opts: { required?: boolean; site?: string | null } = {},
) {
  const findMany = jest.fn(async ({ where }: { where: Where }) => {
    const subjects = where.OR ?? [
      {
        subject_kind: where.subject_kind as string,
        subject_id: where.subject_id as string,
      },
    ];
    const matched = records
      .filter(() => where.tenant_id === TENANT)
      .filter((r) =>
        subjects.some(
          (s) =>
            s.subject_kind === r.subject_kind && s.subject_id === r.subject_id,
        ),
      )
      .sort((a, b) => b.version - a.version);
    const seen = new Set<string>();
    return matched.filter((r) => {
      const key = `${r.subject_kind}.${r.evidence_class}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  });
  const placementRow = {
    id: PLACEMENT,
    tenant_id: TENANT,
    enrollment_id: 'enr-1',
    site_partner_id: opts.site === undefined ? SITE : opts.site,
    requirement_version: 1,
    students: { organization_id: SCHOOL },
  };
  const prisma = {
    industry_attachments: {
      findFirst: jest.fn().mockResolvedValue(placementRow),
    },
    student_program_enrollments: {
      findFirst: jest.fn().mockResolvedValue({ program_id: 'prog-1' }),
    },
    placement_requirements: {
      findFirst: jest
        .fn()
        .mockResolvedValue(
          opts.required === false ? null : { placement_required: true },
        ),
    },
    placement_evidence_records: { findMany },
  };
  return { prisma, placementRow, db: prisma as unknown as PrismaService };
}

const read = (
  db: PrismaService,
  grants: PlacementGrantSource = readGrant,
  organizationScope: typeof SCOPE | undefined = SCOPE,
) =>
  readPlacementEvidenceGaps(db, grants, PLACEMENT, {
    tenantId: TENANT,
    actorId: ACTOR,
    organizationScope,
    now: NOW,
  });

const item = (
  res: Awaited<ReturnType<typeof read>>,
  kind: string,
  cls: string,
) => res.items.find((i) => i.subject_kind === kind && i.evidence_class === cls);

describe('FR-002 placement evidence-gap read', () => {
  it('deny by default: no grant refuses with PLACEMENT.CAPABILITY.UNGRANTED and reads no evidence', async () => {
    const h = harness(allCurrent());
    await expect(
      read(h.db, new DenyAllPlacementGrantSource()),
    ).rejects.toMatchObject({
      code: ErrorCode.PLACEMENT_CAPABILITY_UNGRANTED,
    });
    expect(h.prisma.placement_evidence_records.findMany).not.toHaveBeenCalled();
  });

  it('loads the placement under explicit tenant and leaf-school predicates', async () => {
    const h = harness(allCurrent());
    await read(h.db);
    const where =
      h.prisma.industry_attachments.findFirst.mock.calls[0][0].where;
    expect(where).toMatchObject({
      id: PLACEMENT,
      tenant_id: TENANT,
      students: { organization_id: { in: [SCHOOL] } },
    });
  });

  it('a missing actor scope fails closed (matches no school) and an unseen placement is not found', async () => {
    const h = harness(allCurrent());
    h.prisma.industry_attachments.findFirst.mockResolvedValue(null);
    // Called directly: `read(..., undefined)` would fall back to the SCOPE default.
    await expect(
      readPlacementEvidenceGaps(h.db, readGrant, PLACEMENT, {
        tenantId: TENANT,
        actorId: ACTOR,
        organizationScope: undefined,
        now: NOW,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    const where =
      h.prisma.industry_attachments.findFirst.mock.calls[0][0].where;
    expect(where.students).toEqual({ organization_id: { in: [] } });
  });

  it('all current evidence: every class is Current with owner and validity, nothing blocks', async () => {
    const h = harness(allCurrent());
    const res = await read(h.db);
    expect(res.required).toBe(true);
    expect(res.blocking_count).toBe(0);
    expect(res.items).toHaveLength(PLACEMENT_EVIDENCE_CLASSES.length * 2);
    expect(
      res.items.every((i) => i.status === 'current' && i.gap_reason === null),
    ).toBe(true);
    expect(item(res, 'site', 'insurance')).toMatchObject({
      owner_user_id: OWNER,
      valid_until: FUTURE,
      version: 1,
    });
    expect(res.versions['plan.safeguarding']).toBe(1);
  });

  it('US-92.1: expired site insurance and absent plan emergency contacts are listed with their owners', async () => {
    const records = allCurrent()
      .filter(
        (r) =>
          !(
            r.subject_kind === 'plan' &&
            r.evidence_class === 'complaints_and_emergency_contacts'
          ),
      )
      .map((r) =>
        r.subject_kind === 'site' && r.evidence_class === 'insurance'
          ? { ...r, valid_until: PAST }
          : r,
      );
    const h = harness(records);
    const res = await read(h.db);
    expect(res.blocking_count).toBe(2);
    expect(item(res, 'site', 'insurance')).toMatchObject({
      status: 'expired',
      gap_reason: 'expired',
      owner_user_id: OWNER,
      valid_until: PAST,
    });
    expect(
      item(res, 'plan', 'complaints_and_emergency_contacts'),
    ).toMatchObject({
      status: 'missing',
      gap_reason: 'missing',
      owner_user_id: null,
    });
    expect(res.versions['site.insurance']).toBeUndefined();
  });

  it.each([...PLACEMENT_EVIDENCE_CLASSES])(
    'each omitted plan class (%s) independently blocks',
    async (cls) => {
      const h = harness(
        allCurrent().filter(
          (r) => !(r.subject_kind === 'plan' && r.evidence_class === cls),
        ),
      );
      const res = await read(h.db);
      expect(res.blocking_count).toBe(1);
      expect(item(res, 'plan', cls)?.status).toBe('missing');
    },
  );

  it('evidence not yet valid blocks as missing and keeps the evaluator reason', async () => {
    const records = allCurrent().map((r) =>
      r.subject_kind === 'site' && r.evidence_class === 'safeguarding'
        ? { ...r, valid_from: FUTURE }
        : r,
    );
    const res = await read(harness(records).db);
    expect(item(res, 'site', 'safeguarding')).toMatchObject({
      status: 'missing',
      gap_reason: 'not_yet_valid',
    });
  });

  it('no site linked: every site class is missing (no site flag substitutes for evidence)', async () => {
    const res = await read(harness(allCurrent(), { site: null }).db);
    const site = res.items.filter((i) => i.subject_kind === 'site');
    expect(
      site.every(
        (i) => i.status === 'missing' && i.gap_reason === 'no_site_linked',
      ),
    ).toBe(true);
    expect(
      res.items
        .filter((i) => i.subject_kind === 'plan')
        .every((i) => i.status === 'current'),
    ).toBe(true);
  });

  it('a programme version with no published requirement creates no requirement', async () => {
    const res = await read(harness([], { required: false }).db);
    expect(res).toMatchObject({
      required: false,
      blocking_count: 0,
      items: [],
      versions: {},
    });
  });

  it('agrees with the approval gate: the same gaps refuse approval', async () => {
    const records = allCurrent().filter(
      (r) => r.evidence_class !== 'insurance',
    );
    const h = harness(records);
    const res = await read(h.db);
    const blocking = res.items
      .filter((i) => i.status !== 'current')
      .map((i) => `${i.subject_kind}.${i.evidence_class}`)
      .sort();
    let gateGaps: string[] = [];
    try {
      await gateApprovalEvidence(h.db, h.placementRow, undefined, NOW);
    } catch (err) {
      const details = (
        err as {
          getResponse(): {
            details?: {
              gaps: { subject_kind: string; evidence_class: string }[];
            };
          };
        }
      ).getResponse().details;
      gateGaps = (details?.gaps ?? [])
        .map((g) => `${g.subject_kind}.${g.evidence_class}`)
        .sort();
    }
    expect(blocking).toEqual(['plan.insurance', 'site.insurance']);
    expect(gateGaps).toEqual(blocking);
  });
});
