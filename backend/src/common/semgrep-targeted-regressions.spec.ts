import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { todayAsDate } from '../learner-membership/transfer-saga.helper';
import { resolveCreatorAssignmentVersion } from '../lms/lms-creator-assignment-version.helper';
import { recordAccrual } from '../staff/work-leave/work-leave-leave-policy.helper';
import {
  actor,
  fakeDeps,
  ORG,
  STAFF_ID,
  uuid,
} from '../staff/work-leave/work-leave-fixture.spec-helper';
import { requireOfferAsTerms } from '../tenancy-lifecycle/offer-verdict.helper';
import { offerTermsDigest } from '../tenancy-lifecycle/commercial-offer-terms.helper';
import {
  makeOfferDb,
  offerRow,
  TENANT_A,
  TENANT_B,
  NOW,
} from '../tenancy-lifecycle/testing/offer-db.fixture';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

// Real tenant-timezone resolver, with only the database boundary doubled.
describe('targeted invariant regressions', () => {
  afterEach(() => jest.useRealTimers());

  it.each([
    ['Africa/Nairobi', '2026-11-19T22:30:00Z', '2026-11-20'],
    ['Atlantic/Cape_Verde', '2026-11-19T00:30:00Z', '2026-11-18'],
  ])(
    'uses the %s calendar day for transfer closure, teaching authority and accrual',
    async (timezone, instant, day) => {
      jest.useFakeTimers().setSystemTime(new Date(instant));
      const tenants = { findUnique: jest.fn().mockResolvedValue({ timezone }) };
      const class_subjects = { findMany: jest.fn().mockResolvedValue([]) };
      const prisma = staffedAt(
        { tenants, class_subjects },
        'school-1',
      ) as unknown as PrismaService;
      await expect(todayAsDate(prisma, 'tenant')).resolves.toEqual(
        new Date(`${day}T00:00:00.000Z`),
      );
      await resolveCreatorAssignmentVersion(
        prisma,
        'tenant',
        'teacher',
        { kind: 'class_subject', class_id: 'class', subject_id: 'subject' },
        ['teacher'],
      );
      expect(class_subjects.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            tenant_id: 'tenant',
            OR: [
              { effective_to: null },
              { effective_to: { gte: new Date(`${day}T00:00:00.000Z`) } },
            ],
          }),
        }),
      );
      const f = fakeDeps();
      Object.assign(f.prisma, { tenants });
      f.prisma.leave_policy_versions.findFirst.mockResolvedValue({
        id: 'policy',
        leave_types: [{ code: 'ANNUAL', accrual_days: '2' }],
      });
      await recordAccrual(f.deps, actor, {
        intent_id: uuid(3),
        staff_id: STAFF_ID,
        leave_type_code: 'ANNUAL',
        days: '1',
      });
      expect(f.prisma.leave_policy_versions.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: actor.tenantId,
          organization_id: ORG,
          effective_from: { lte: new Date(`${day}T00:00:00.000Z`) },
        },
        orderBy: { effective_from: 'desc' },
      });
      expect(tenants.findUnique).toHaveBeenCalledWith({
        where: { id: actor.tenantId },
        select: { timezone: true },
      });
    },
  );

  it('scopes both presented and latest approved offer reads to the eligible tenant', async () => {
    const offer = offerRow();
    const commercial_offers = {
      findUnique: jest.fn().mockResolvedValue(offer),
      findFirst: jest.fn().mockResolvedValue({ version: offer.version }),
    };
    const tx = {
      tenants: {
        findUnique: jest
          .fn()
          .mockResolvedValue({ country_code: 'KE', currency: 'KES' }),
      },
      commercial_offers,
      plan_feature_catalog: { findFirst: jest.fn().mockResolvedValue(null) },
    } as unknown as Prisma.TransactionClient;
    await expect(
      requireOfferAsTerms(
        tx,
        TENANT_A,
        {
          offer_id: offer.id,
          offer_version: offer.version,
          terms_digest: offerTermsDigest(offer),
        },
        NOW,
      ),
    ).resolves.toEqual(offer);
    expect(commercial_offers.findUnique).toHaveBeenCalledWith({
      where: { id: offer.id, eligible_tenant_id: TENANT_A },
    });
    expect(commercial_offers.findFirst).toHaveBeenCalledWith({
      where: {
        offer_key: offer.offer_key,
        eligible_tenant_id: TENANT_A,
        state: 'approved',
      },
      orderBy: { version: 'desc' },
      select: { version: true },
    });
  });

  it('refuses a foreign offer without reading its latest version', async () => {
    const offer = offerRow({ eligible_tenant_id: TENANT_B });
    const db = makeOfferDb([offer]);
    await expect(
      requireOfferAsTerms(
        db.tx,
        TENANT_A,
        {
          offer_id: offer.id,
          offer_version: offer.version,
          terms_digest: offerTermsDigest(offer),
        },
        NOW,
      ),
    ).rejects.toMatchObject({
      code: 'SAAS.OFFER.UNAVAILABLE',
      details: { reason: 'missing' },
    });
    expect(db.tx.commercial_offers.findFirst).not.toHaveBeenCalled();
  });
});
