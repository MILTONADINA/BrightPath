import { AcademicResourceVersionService } from './academic-resource-version.service';
import { toResourceView } from './academic-resource-version.helper';
import {
  ACTOR,
  INTENT,
  SCHOOL,
  SCHOOL_SCOPE,
  TENANT,
  prismaDouble,
} from './academic-versions-fixture.spec-helper';

jest.mock('../common/tenant-timezone.util', () => ({
  resolveTenantLocalDate: jest.fn().mockResolvedValue('2027-02-01'),
}));

const dto = {
  intent_id: INTENT,
  name: 'Workshop 3',
  resource_kind: 'workshop',
  capacity: 18,
  effective_from: '2027-01-11',
  availability: [{ weekday: 3, starts_at: '07:30', ends_at: '15:30' }],
  accessibility: ['ramp'],
  safety_assertions: [
    {
      kind: 'extinguisher_check',
      evidence_ref: 'ref-9',
      expires_on: '2027-12-31',
    },
  ],
  evidence_provenance: 'Facilities audit',
};

describe('BP-ACADEMIC-RESOURCE-VERSION-001 FR-037 a resource is one effective-dated version in one school leaf that never reserves, grants or certifies', () => {
  it('BP-ACADEMIC-RESOURCE-VERSION-001 FR-037: defining a resource stores version 1 in the caller school with exact attributes and reserves nothing', async () => {
    const create = jest
      .fn()
      .mockImplementation(({ data }) =>
        Promise.resolve({ ...data, id: 'r1', published_at: new Date() }),
      );
    const prisma = prismaDouble({
      academic_resource_versions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create,
      },
    } as never);
    const view = await new AcademicResourceVersionService(prisma).publish(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      dto,
    );
    expect(create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL,
      version_no: 1,
      capacity: 18,
      resource_kind: 'workshop',
      accessibility: ['ramp'],
      evidence_provenance: 'Facilities audit',
      status: 'published',
    });
    expect(view.reserves_capacity).toBe(false);
  });

  it('BP-ACADEMIC-RESOURCE-VERSION-001 FR-037: a safety assertion stays UNVERIFIED or EXPIRED and never satisfies the safety gate', async () => {
    const create = jest
      .fn()
      .mockImplementation(({ data }) =>
        Promise.resolve({ ...data, id: 'r1', published_at: new Date() }),
      );
    const prisma = prismaDouble({
      academic_resource_versions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create,
      },
    } as never);
    const view = await new AcademicResourceVersionService(prisma).publish(
      ACTOR,
      TENANT,
      SCHOOL_SCOPE,
      dto,
    );
    expect(view.safety_assertions[0]).toMatchObject({
      label: 'UNVERIFIED',
      satisfies_safety_gate: false,
    });
    const expired = toResourceView(
      {
        id: 'r1',
        resource_key: 'k',
        version_no: 1,
        name: 'W',
        resource_kind: 'workshop',
        capacity: 5,
        effective_from: new Date('2027-01-11T00:00:00Z'),
        availability: [],
        accessibility: [],
        safety_assertions: [
          { kind: 'gas', evidence_ref: null, expires_on: '2027-01-31' },
        ],
        evidence_provenance: 'x',
        status: 'published',
        published_at: new Date(),
        intent_id: INTENT,
        intent_digest: 'd',
      } as never,
      '2027-02-01',
    );
    expect(expired.safety_assertions[0]).toMatchObject({
      label: 'EXPIRED',
      satisfies_safety_gate: false,
    });
  });

  it('BP-ACADEMIC-RESOURCE-VERSION-001 FR-037: an invalid availability window refuses before any write', async () => {
    const create = jest.fn();
    const prisma = prismaDouble({
      academic_resource_versions: {
        findFirst: jest.fn().mockResolvedValue(null),
        create,
      },
    } as never);
    await expect(
      new AcademicResourceVersionService(prisma).publish(
        ACTOR,
        TENANT,
        SCHOOL_SCOPE,
        {
          ...dto,
          availability: [{ weekday: 3, starts_at: '16:00', ends_at: '08:00' }],
        },
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'ACADEMIC_RESOURCE_VALUE_INVALID',
      }),
    });
    expect(create).not.toHaveBeenCalled();
  });
});
