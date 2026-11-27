import { projectOccupancy } from '../boarding/boarding-occupancy.helper';
import { TENANT_WIDE_BOARDING_SCOPE } from '../boarding/boarding-organization-scope.helper';
import { readClinicVisitItems } from '../clinic-visits/clinic-visit-items.helper';
import { loadReviewStates } from '../disciplinary/conduct/conduct-measure-review.helper';
import { TranscriptFeeAccessService } from '../grades/transcript-fee-access.service';
import { loadDirectoryCandidates } from '../alumni/alumni-directory-mentorship.helper';

/**
 * Internal id-keyed reads carry an explicit `take` equal to a provable bound
 * (unique key, distinct key, or the caller-capped id list).
 */
describe('bounded internal reads pass a provable take', () => {
  it('clinic items: unique (visit, kind) bounds rows to visits x kinds', async () => {
    const findMany = jest.fn(async () => []);
    await readClinicVisitItems(
      { clinic_visit_items: { findMany } } as never,
      't1',
      'school-a',
      ['v1', 'v2'],
    );
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        take: 6,
        where: expect.objectContaining({
          kind: { in: ['diagnosis', 'treatment', 'prescription'] },
        }),
      }),
    );
  });

  it('conduct reviews: distinct measure id bounds both reads by measure count', async () => {
    const findMany = jest.fn(async () => []);
    await loadReviewStates(
      { conduct_measure_reviews: { findMany } } as never,
      't1',
      ['o1'],
      ['m1', 'm2', 'm3'],
    );
    expect(findMany).toHaveBeenCalledTimes(2);
    for (const [arg] of findMany.mock.calls as unknown as [
      { take: number },
    ][]) {
      expect(arg.take).toBe(3);
    }
  });

  it('occupancy: distinct learner bounds both reads by requested learners', async () => {
    const findMany = jest.fn(async () => []);
    await projectOccupancy(
      { boarding_occupancy_observations: { findMany } } as never,
      't1',
      ['s1', 's2'],
      TENANT_WIDE_BOARDING_SCOPE,
    );
    expect(findMany).toHaveBeenCalledTimes(2);
    for (const [arg] of findMany.mock.calls as unknown as [
      { take: number },
    ][]) {
      expect(arg.take).toBe(2);
    }
  });

  it('transcript fee total: newest obligation per request, bounded by request count', async () => {
    const obligations = jest.fn(async () => []);
    const prisma = {
      user_roles: {
        findMany: jest.fn(async () => [
          { role: 'registrar', organization_id: null },
        ]),
      },
      transcript_requests: {
        findMany: jest.fn(async () => [{ id: 'r1' }, { id: 'r2' }]),
      },
      transcript_fee_obligations: { findMany: obligations },
    };
    await new TranscriptFeeAccessService(
      prisma as never,
    ).totalCurrentObligations('s1', 't1', 'u1');
    expect(obligations).toHaveBeenCalledWith(
      expect.objectContaining({ take: 2, distinct: ['request_id'] }),
    );
  });

  it('alumni directory offers: distinct alumnus bounded by the candidate page', async () => {
    const alumni = jest.fn(async () => [
      { id: 'a1', alumni_employment: [] },
      { id: 'a2', alumni_employment: [] },
    ]);
    const offers = jest.fn(async () => []);
    await loadDirectoryCandidates(
      {
        alumni: { findMany: alumni },
        mentor_offers: { findMany: offers },
      } as never,
      { tenantId: 't1', organizationId: 'o1' } as never,
    );
    expect(offers).toHaveBeenCalledWith(
      expect.objectContaining({ take: 2, distinct: ['alumni_id'] }),
    );
  });
});
