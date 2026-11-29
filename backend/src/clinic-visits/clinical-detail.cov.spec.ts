import { DomainException } from '../common/errors/domain.exception';
import {
  readClinicalEncounterDetail,
  readClinicalMedicationOrderDetail,
} from './clinical-detail.helper';
import * as helper from './clinical.helper';
import { ClinicalProjection } from './dto/clinical.dto';

const code = async (p: Promise<unknown>) => {
  try {
    await p;
  } catch (e) {
    return e instanceof DomainException
      ? (e.getResponse() as { code: string }).code
      : 'other';
  }
  return null;
};
const scope = { tenantWide: false, organizationIds: ['o'] };
const ctx = { tenantId: 't', actorId: 'a', scope } as never;
const q = { purpose: 'care' } as never;

function mk(located: unknown) {
  const prisma: Record<string, any> = {
    clinic_visits: { findFirst: jest.fn() },
    clinical_medication_orders: { findFirst: jest.fn() },
  };
  prisma.clinic_visits.findFirst
    .mockResolvedValueOnce(located)
    .mockResolvedValue(null);
  prisma.clinical_medication_orders.findFirst
    .mockResolvedValueOnce(located)
    .mockResolvedValue(null);
  prisma.$transaction = jest.fn((fn: (t: unknown) => unknown) => fn(prisma));
  return prisma;
}

beforeEach(() => {
  jest
    .spyOn(helper, 'resolveClinicalLearner')
    .mockResolvedValue({ organizationId: 'o', learnerId: 'l' } as never);
  jest
    .spyOn(helper, 'requireReadProjection')
    .mockResolvedValue(ClinicalProjection.CLINICAL);
});
afterEach(() => jest.restoreAllMocks());

describe('clinical detail reads', () => {
  it('require a scope before any read', async () => {
    const prisma = mk(null);
    expect(
      await code(
        readClinicalEncounterDetail(
          prisma as never,
          {} as never,
          { tenantId: 't', actorId: 'a' } as never,
          'e',
          q,
        ),
      ),
    ).not.toBeNull();
    expect(prisma.clinic_visits.findFirst).not.toHaveBeenCalled();
  });

  it('answers 404 when the learner resolves to a different school than the encounter', async () => {
    const prisma = mk({ id: 'e', organization_id: 'other', student_id: 'l' });
    expect(
      await code(
        readClinicalEncounterDetail(prisma as never, {} as never, ctx, 'e', q),
      ),
    ).not.toBeNull();
    expect(prisma.clinic_visits.findFirst.mock.calls[0][0].where).toMatchObject(
      { id: 'e', tenant_id: 't', organization_id: { in: ['o'] } },
    );
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('answers 404 when the encounter vanishes inside the read transaction', async () => {
    const prisma = mk({ id: 'e', organization_id: 'o', student_id: 'l' });
    expect(
      await code(
        readClinicalEncounterDetail(prisma as never, {} as never, ctx, 'e', q),
      ),
    ).not.toBeNull();
    expect(prisma.clinic_visits.findFirst.mock.calls[1][0].where).toMatchObject(
      {
        id: 'e',
        tenant_id: 't',
        organization_id: 'o',
        student_id: 'l',
        deleted_at: null,
        restricted_at: null,
      },
    );
  });

  it('answers 404 when the medication order vanishes inside the read transaction', async () => {
    const prisma = mk({ id: 'm', organization_id: 'o', learner_id: 'l' });
    expect(
      await code(
        readClinicalMedicationOrderDetail(
          prisma as never,
          {} as never,
          ctx,
          'm',
          q,
        ),
      ),
    ).not.toBeNull();
    expect(
      prisma.clinical_medication_orders.findFirst.mock.calls[1][0].where,
    ).toMatchObject({
      id: 'm',
      tenant_id: 't',
      organization_id: 'o',
      learner_id: 'l',
    });
  });
});
