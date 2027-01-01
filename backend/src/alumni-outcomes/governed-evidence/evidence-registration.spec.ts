import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { AlumniOutcomesModule } from '../alumni-outcomes.module';
import {
  EVIDENCE_RECEIPT_READER,
  EVIDENCE_RELEASE_ADMISSION,
  EvidenceReceiptReader,
  EvidenceReleaseAdmission,
  NAMED_EVIDENCE_APPROVER,
  NamedEvidenceApprover,
} from './evidence-contract';
import {
  Harness,
  build,
  ctx,
  families,
  factories,
  receiptId,
  reviewer,
  subjects,
} from './evidence-fixtures.spec';
import { GovernedAlumniEvidenceService } from './governed-alumni-evidence.service';
import { prismaTxDouble } from '../../common/testing/prisma-double.spec-helper';
import { NamedApproverService } from '../../approver-grants/named-approver.service';

// The refusing cases hold the closed list without the four names
// approver-grants round 4 adds, before and after it joins.
jest.mock('../../approver-grants/approver-families', () => {
  const actual = jest.requireActual<
    typeof import('../../approver-grants/approver-families')
  >('../../approver-grants/approver-families');
  const pending = [
    'METRIC_VALUES',
    'GEOGRAPHY',
    'JOURNEY',
    'WIRE_PREREQUISITE',
  ];
  return {
    ...actual,
    APPROVER_FAMILIES: actual.APPROVER_FAMILIES.filter(
      (family: string) => !pending.includes(family),
    ),
  };
});

const code = (value: string) => ({ response: { code: value } });
const open = { isAdmitted: jest.fn().mockResolvedValue(true) };

/** The module's own providers: only the database (and `replaced`) is fake. */
async function registered(h: Harness, replaced: [string, unknown][] = []) {
  const builder = Test.createTestingModule({
    providers: [
      ...Reflect.getMetadata('providers', AlumniOutcomesModule),
      // Imported by the module; the approver binding asks it.
      NamedApproverService,
      { provide: PrismaService, useValue: h.prisma },
    ],
  });
  for (const [token, value] of replaced) {
    builder.overrideProvider(token).useValue(value);
  }
  return builder.compile();
}

describe('AC3 registered default bindings', () => {
  // Release admission stays closed in a release-restricted runtime.
  beforeEach(() => {
    process.env.VERCEL_ENV = 'production';
  });
  afterEach(() => {
    delete process.env.VERCEL_ENV;
  });

  it.each(families)(
    'refuse every %s step before any access',
    async (family) => {
      const h = await build(factories[family]());
      const module = await registered(h);
      const service = await module.resolve(GovernedAlumniEvidenceService);
      for (const step of [
        () => service.submit(ctx, family, receiptId),
        () => service.publish(reviewer, family, receiptId),
        () => service.readInForce(ctx, family, subjects[family]),
      ]) {
        await expect(step()).rejects.toMatchObject(
          code('ALUMNI.EVIDENCE.RELEASE_DISABLED'),
        );
      }
      expect(h.prisma.$transaction).not.toHaveBeenCalled();
      expect(
        h.tx.alumni_evidence_publications.findFirst,
      ).not.toHaveBeenCalled();
    },
  );

  it('none of the three default bindings admits anything', async () => {
    const module = await registered(await build());
    const admission = module.get<EvidenceReleaseAdmission>(
      EVIDENCE_RELEASE_ADMISSION,
    );
    const approvers = await module.resolve<NamedEvidenceApprover>(
      NAMED_EVIDENCE_APPROVER,
    );
    const reader = module.get<EvidenceReceiptReader>(EVIDENCE_RECEIPT_READER);
    await expect(admission.isAdmitted(ctx, 'JOURNEY')).resolves.toBe(false);
    await expect(
      approvers.isNamedApprover(ctx.organizationId, 'JOURNEY', ctx.actorId),
    ).resolves.toBe(false);
    await expect(
      reader.loadVerified(
        prismaTxDouble({
          alumni_journey_records: {
            findFirst: jest.fn().mockResolvedValue(null),
          },
        }),
        ctx,
        'JOURNEY',
        receiptId,
      ),
    ).resolves.toBeNull();
  });

  it('with only release opened, an unverified receipt is still refused', async () => {
    const h = await build();
    // FR-019: the stored reader finds no receipt and no verification.
    const none = { findFirst: jest.fn().mockResolvedValue(null) };
    Object.assign(h.tx, {
      alumni_evidence_receipts: none,
      alumni_evidence_receipt_verifications: none,
    });
    const module = await registered(h, [[EVIDENCE_RELEASE_ADMISSION, open]]);
    const service = await module.resolve(GovernedAlumniEvidenceService);
    await expect(
      service.submit(ctx, 'METRIC_VALUES', receiptId),
    ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.UNAVAILABLE'));
    expect(h.tx.alumni_evidence_submissions.rows).toHaveLength(0);
  });

  it('with release and receipts opened, the default approver still refuses', async () => {
    const h = await build();
    const module = await registered(h, [
      [EVIDENCE_RELEASE_ADMISSION, open],
      [EVIDENCE_RECEIPT_READER, h.reader],
    ]);
    const service = await module.resolve(GovernedAlumniEvidenceService);
    await service.submit(ctx, 'METRIC_VALUES', receiptId);
    await expect(
      service.publish(reviewer, 'METRIC_VALUES', receiptId),
    ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.NAMED_APPROVER_REQUIRED'));
    expect(h.tx.alumni_evidence_publications.rows).toHaveLength(0);
  });
});
