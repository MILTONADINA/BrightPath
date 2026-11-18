import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ClinicalEncounterCreateService } from './clinical-encounter-create.service';
import {
  UnconfiguredClinicalEncounterCreate,
  requireReadProjection,
  resolveClinicalLearner,
} from './clinical.helper';
import * as helper from './clinical.helper';

jest.mock('../clinical-encounters/clinical-consent-policy.helper', () => ({
  requireCurrentConsentPolicy: jest.fn().mockResolvedValue({ id: 'pol' }),
}));

const grant = { tenantId: 't', organizationId: 'o', learnerId: 'l' };
const unique = () => new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: 'x' });
const code = async (p: Promise<unknown>) => {
  try { await p; } catch (e) { return (e as DomainException).getResponse() as { code: string }; }
  return null;
};

describe('clinical.helper edges', () => {
  it('the unconfigured port grants nothing', async () => {
    const port = new UnconfiguredClinicalEncounterCreate();
    expect(await port.hasEncounterCreateAuthority()).toBe(false);
    expect(await port.assentForEncounter()).toBe(false);
  });

  it('refuses a learner resolution without an organization scope, before any read', async () => {
    const prisma = { students: { findFirst: jest.fn() } };
    expect(await code(resolveClinicalLearner(prisma as never, 't', 'l', undefined))).not.toBeNull();
    expect(prisma.students.findFirst).not.toHaveBeenCalled();
  });

  it('requires a purpose and a granted read projection', async () => {
    const purposes = { readGrant: jest.fn().mockResolvedValue(null) };
    expect(await code(requireReadProjection(purposes as never, grant as never, 'x' as never, undefined))).not.toBeNull();
    expect(purposes.readGrant).not.toHaveBeenCalled();
    expect(await code(requireReadProjection(purposes as never, grant as never, 'x' as never, 'care'))).not.toBeNull();
    expect(purposes.readGrant).toHaveBeenCalledWith({ ...grant, resource: 'x', purpose: 'care' });
  });
});

describe('ClinicalEncounterCreateService', () => {
  const dto = { learner_id: 'l', intent_id: 'i' } as never;
  function mk() {
    const prisma = {
      clinic_visit_intents: { findFirst: jest.fn().mockResolvedValue(null) },
      clinic_visits: { findFirst: jest.fn() },
    };
    const authority = { hasEncounterCreateAuthority: jest.fn().mockResolvedValue(true), assentForEncounter: jest.fn().mockResolvedValue(true) };
    jest.spyOn(helper, 'resolveClinicalLearner').mockResolvedValue({ organizationId: 'o', learnerId: 'l' } as never);
    const svc = new ClinicalEncounterCreateService(prisma as never, authority as never);
    return { prisma, svc };
  }
  afterEach(() => jest.restoreAllMocks());

  it('after a lost race with no visible winner reports an intent conflict', async () => {
    const { svc } = mk();
    (svc as unknown as { write: jest.Mock }).write = jest.fn().mockRejectedValue(unique());
    expect((await code(svc.create('t', 'a', { tenantWide: true, organizationIds: [] }, dto)))).not.toBeNull();
  });

  it('rethrows non-unique write failures', async () => {
    const { svc } = mk();
    const boom = new Error('boom');
    (svc as unknown as { write: jest.Mock }).write = jest.fn().mockRejectedValue(boom);
    await expect(svc.create('t', 'a', { tenantWide: true, organizationIds: [] }, dto)).rejects.toBe(boom);
  });

  it('a matching winner replays, but a vanished stored encounter is a 404', async () => {
    const { svc, prisma } = mk();
    (svc as unknown as { write: jest.Mock }).write = jest.fn().mockRejectedValue(unique());
    const digest = helper.encounterCreateDigest({ tenantId: 't', organizationId: 'o', actorId: 'a', intentId: 'i' }, 'l', dto);
    prisma.clinic_visit_intents.findFirst.mockResolvedValueOnce(null).mockResolvedValueOnce({
      organization_id: 'o', visit_id: 'v', operation: helper.ENCOUNTER_CREATE_OPERATION, actor_id: 'a', effect_digest: digest,
    });
    prisma.clinic_visits.findFirst.mockResolvedValue(null);
    expect(await code(svc.create('t', 'a', { tenantWide: true, organizationIds: [] }, dto))).not.toBeNull();
    expect(prisma.clinic_visits.findFirst.mock.calls[0][0].where).toMatchObject({
      id: 'v', tenant_id: 't', organization_id: 'o', student_id: 'l',
    });
  });
});
