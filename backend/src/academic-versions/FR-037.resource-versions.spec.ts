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

/**
 * FR-037 (BP-ACADEMIC-RESOURCE-VERSION-001): one effective-dated, stable-identity
 * resource version in one school leaf; defining it never reserves capacity, grants
 * access or certifies safety.
 */
describe('FR-037 resource versions', () => {
  const dto = {
    intent_id: INTENT,
    name: 'Lab 2',
    resource_kind: 'laboratory',
    capacity: 32,
    effective_from: '2027-01-06',
    availability: [{ weekday: 1, starts_at: '08:00', ends_at: '16:00' }],
    accessibility: ['step_free_access'],
    safety_assertions: [
      {
        kind: 'fire_exit_inspection',
        evidence_ref: 'cert-17',
        expires_on: '2027-12-31',
      },
    ],
    evidence_provenance: 'Site walk by the deputy principal',
  };

  it('records one version in the caller school with safety stored as a claim, not a certificate', async () => {
    const create = jest
      .fn()
      .mockImplementation(({ data }) =>
        Promise.resolve({
          ...data,
          id: 'r1',
          effective_from: data.effective_from,
          published_at: new Date(),
        }),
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
      safety_assertions: [
        {
          kind: 'fire_exit_inspection',
          evidence_ref: 'cert-17',
          expires_on: '2027-12-31',
        },
      ],
    });
    expect(view.reserves_capacity).toBe(false);
    expect(view.safety_assertions[0]).toMatchObject({
      label: 'UNVERIFIED',
      satisfies_safety_gate: false,
    });
  });

  it('an impossible availability window refuses before any write', async () => {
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
          availability: [{ weekday: 2, starts_at: '15:00', ends_at: '09:00' }],
        },
      ),
    ).rejects.toMatchObject({
      response: expect.objectContaining({
        code: 'ACADEMIC_RESOURCE_VALUE_INVALID',
      }),
    });
    expect(create).not.toHaveBeenCalled();
  });

  it('a past-dated assertion is labelled EXPIRED and still never satisfies the gate', () => {
    const view = toResourceView(
      {
        id: 'r1',
        resource_key: 'k',
        version_no: 1,
        name: 'Lab',
        resource_kind: 'laboratory',
        capacity: 10,
        effective_from: new Date('2027-01-06T00:00:00Z'),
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
    expect(view.safety_assertions[0]).toMatchObject({
      label: 'EXPIRED',
      satisfies_safety_gate: false,
    });
  });
});
