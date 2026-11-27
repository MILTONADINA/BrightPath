jest.mock('./timetable-version-scope.helper', () => ({
  timetableVersionSchool: jest.fn().mockResolvedValue('org-1'),
}));

import { Prisma } from '@prisma/client';
import { TimetableVersionPolicyService } from './timetable-version-policy.service';

const dto: any = {
  intent_id: 'i1',
  allocation_model: 'A',
  collision_rule: 'R',
  margin_before_min: 1,
  margin_after_min: 2,
  notice_minutes: 3,
  custody_minutes: 4,
  accommodation_version: 'v',
  max_slots_per_version: 10,
  max_slots_per_request: 5,
};
const scope = { tenantWide: false, organizationIds: ['org-1'] };
const unique = () =>
  new Prisma.PrismaClientKnownRequestError('u', {
    code: 'P2002',
    clientVersion: 'x',
  });

function build(create: jest.Mock, findFirst: jest.Mock) {
  const prisma: any = { timetable_policy_versions: { findFirst, create } };
  return { prisma, service: new TimetableVersionPolicyService(prisma) };
}

describe('TimetableVersionPolicyService concurrent append', () => {
  it('returns the winner when a concurrent identical intent took the version number', async () => {
    const winner = { ...dto, id: 'w' };
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce(null) // replay by intent
      .mockResolvedValueOnce({ version_no: 2 }) // latest
      .mockResolvedValueOnce(winner); // winner by intent after unique violation
    const { service, prisma } = build(
      jest.fn().mockRejectedValue(unique()),
      findFirst,
    );
    await expect(service.create('actor', 'tn', scope, dto)).resolves.toBe(
      winner,
    );
    expect(
      prisma.timetable_policy_versions.create.mock.calls[0][0].data,
    ).toMatchObject({
      tenant_id: 'tn',
      organization_id: 'org-1',
      version_no: 3,
    });
  });

  it('reports a version conflict when the unique violation has no matching winner', async () => {
    const findFirst = jest.fn().mockResolvedValue(null);
    const { service } = build(jest.fn().mockRejectedValue(unique()), findFirst);
    await expect(
      service.create('actor', 'tn', scope, dto),
    ).rejects.toMatchObject({ code: 'TIMETABLE.VERSION_CONFLICT' });
  });

  it('rethrows non-unique write errors unchanged', async () => {
    const boom = new Error('db down');
    const { service } = build(
      jest.fn().mockRejectedValue(boom),
      jest.fn().mockResolvedValue(null),
    );
    await expect(service.create('actor', 'tn', scope, dto)).rejects.toBe(boom);
  });
});
