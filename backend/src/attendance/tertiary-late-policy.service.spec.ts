import { TertiaryLatePolicyService } from './tertiary-late-policy.service';
import {
  actor,
  asPrisma,
  grant,
  INTENT,
  prismaMock,
  SCHOOL,
  TENANT,
  type PrismaMock,
} from './tertiary-attendance-fixture.spec-helper';

const POLICY = '88888888-8888-4888-8888-888888888888';

describe('FR-005 / US-86.4 late semantics come only from the approved session policy', () => {
  let prisma: PrismaMock;
  let service: TertiaryLatePolicyService;

  beforeEach(() => {
    prisma = prismaMock();
    service = new TertiaryLatePolicyService(asPrisma(prisma));
    prisma.attendance_policy_versions.findFirst.mockResolvedValue({
      id: POLICY,
    });
  });

  it('FR-005 no late policy row means no grace and no late conversion', async () => {
    grant(prisma, 'tertiary.attendance.late_policy.configure');
    await expect(service.read(actor(), POLICY)).resolves.toMatchObject({
      version_no: 0,
      late_semantics_active: false,
      grace_interval_minutes: null,
    });
    for (const minutes of [0, 10, 15, 45]) {
      await expect(
        service.lateStateOf(actor(), POLICY, minutes),
      ).resolves.toEqual({
        state: 'NO_LATE_SEMANTICS',
        minutes,
      });
    }
  });

  it('US-86.4 removing the policy writes a REMOVED version and leaves no grace', async () => {
    grant(prisma, 'tertiary.attendance.late_policy.configure');
    prisma.attendance_late_policies.findFirst
      .mockResolvedValueOnce(null) // intent replay
      .mockResolvedValueOnce({ id: 'late-1', version_no: 1 }); // head
    prisma.attendance_late_policies.create.mockImplementation(({ data }) =>
      Promise.resolve({ id: 'late-2', ...data }),
    );
    const view = await service.configure(actor(), POLICY, {
      intent_id: INTENT,
      base_version: 1,
      remove: true,
    });
    expect(prisma.attendance_late_policies.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          tenant_id: TENANT,
          organization_id: SCHOOL,
          status: 'REMOVED',
          grace_interval_minutes: null,
          version_no: 2,
          supersedes_id: 'late-1',
        }),
      }),
    );
    expect(view.late_semantics_active).toBe(false);
    expect(prisma.audit_logs.create).toHaveBeenCalled();
  });

  it('US-86.4 a stale base version is refused', async () => {
    grant(prisma, 'tertiary.attendance.late_policy.configure');
    prisma.attendance_late_policies.findFirst
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'late-1', version_no: 3 });
    await expect(
      service.configure(actor(), POLICY, {
        intent_id: INTENT,
        base_version: 1,
        remove: false,
        grace_interval_minutes: 7,
        late_state_meaning: 'late arrival',
      }),
    ).rejects.toMatchObject({ code: 'TERTIARY_ATTENDANCE.BASE.STALE' });
    expect(prisma.attendance_late_policies.create).not.toHaveBeenCalled();
  });

  it('FR-005 a role title without the capability grant is refused', async () => {
    await expect(service.read(actor(), POLICY)).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.CAPABILITY.REQUIRED',
    });
  });

  it('FR-005 a session policy of another school leaf is not found', async () => {
    grant(prisma, 'tertiary.attendance.late_policy.configure');
    prisma.attendance_policy_versions.findFirst.mockResolvedValue(null);
    await expect(service.read(actor(), POLICY)).rejects.toMatchObject({
      code: 'TERTIARY_ATTENDANCE.RESOURCE.NOT_FOUND',
    });
    expect(prisma.attendance_policy_versions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: POLICY, tenant_id: TENANT, organization_id: SCHOOL },
      }),
    );
  });
});
