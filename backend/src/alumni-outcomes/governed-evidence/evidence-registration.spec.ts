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
import { asDouble } from '../../common/testing/prisma-double.spec-helper';

const code = (value: string) => ({ response: { code: value } });
const open = { isAdmitted: jest.fn().mockResolvedValue(true) };

/** The module's own providers: only the database (and `replaced`) is fake. */
async function registered(h: Harness, replaced: [string, unknown][] = []) {
  const builder = Test.createTestingModule({
    providers: [
      ...Reflect.getMetadata('providers', AlumniOutcomesModule),
      { provide: PrismaService, useValue: h.prisma },
    ],
  });
  for (const [token, value] of replaced) {
    builder.overrideProvider(token).useValue(value);
  }
  return builder.compile();
}

describe('AC3 registered default bindings', () => {
  it.each(families)(
    'refuse every %s step before any access',
    async (family) => {
      const h = await build(factories[family]());
      const service = (await registered(h)).get(GovernedAlumniEvidenceService);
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
    const approvers = module.get<NamedEvidenceApprover>(
      NAMED_EVIDENCE_APPROVER,
    );
    const reader = module.get<EvidenceReceiptReader>(EVIDENCE_RECEIPT_READER);
    await expect(admission.isAdmitted(ctx, 'JOURNEY')).resolves.toBe(false);
    await expect(
      approvers.isNamedApprover(ctx.organizationId, 'JOURNEY', ctx.actorId),
    ).resolves.toBe(false);
    await expect(
      reader.loadVerified(asDouble({}), ctx, 'JOURNEY', receiptId),
    ).resolves.toBeNull();
  });

  it('with only release opened, the default receipt reader still refuses', async () => {
    const h = await build();
    const module = await registered(h, [[EVIDENCE_RELEASE_ADMISSION, open]]);
    await expect(
      module
        .get(GovernedAlumniEvidenceService)
        .submit(ctx, 'METRIC_VALUES', receiptId),
    ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.UNAVAILABLE'));
    expect(h.tx.alumni_evidence_submissions.rows).toHaveLength(0);
  });

  it('with release and receipts opened, the default approver still refuses', async () => {
    const h = await build();
    const module = await registered(h, [
      [EVIDENCE_RELEASE_ADMISSION, open],
      [EVIDENCE_RECEIPT_READER, h.reader],
    ]);
    const service = module.get(GovernedAlumniEvidenceService);
    await service.submit(ctx, 'METRIC_VALUES', receiptId);
    await expect(
      service.publish(reviewer, 'METRIC_VALUES', receiptId),
    ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.NAMED_APPROVER_REQUIRED'));
    expect(h.tx.alumni_evidence_publications.rows).toHaveLength(0);
  });
});
