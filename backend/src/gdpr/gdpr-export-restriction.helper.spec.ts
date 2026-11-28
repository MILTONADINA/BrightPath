import {
  describeRestrictedCopies,
  restrictedCopies,
} from './gdpr-export-restriction.helper';

// Feature 83 FR-015 / US-83.8: the access export lists restricted copies, with
// why, and none of their content.
const counts = (clinicVisitsRestricted: number) => ({
  studentsAnonymized: 1,
  enrollmentsSoftDeleted: 0,
  medicalRecordsErased: 0,
  clinicVisitsErased: 0,
  clinicVisitsRestricted,
  immunizationRecordsErased: 0,
  bedsReleased: 0,
  transportReleased: 0,
  notificationsDeleted: 0,
  consentsRevoked: 0,
  rolesRevoked: 0,
  sessionsRevoked: 0,
  preferencesCleared: 0,
});

function prismaWith(metadata: unknown[], live = 0) {
  return {
    security_audit_events: {
      findMany: jest
        .fn()
        .mockResolvedValue(
          metadata.map((m, i) => ({ id: `e${i}`, metadata: m })),
        ),
    },
    clinic_visits: { count: jest.fn().mockResolvedValue(live) },
  };
}

describe('restrictedCopies', () => {
  it('sums the restricted visits every fulfilled erasure of this subject recorded, plus live ones', async () => {
    const prisma = prismaWith(
      [
        { rights_case_id: 'c1', erasure_counts: counts(2) },
        { rights_case_id: 'c2', erasure_counts: counts(1) },
        // A completion row from before the restriction holds nothing restricted.
        null,
      ],
      1,
    );
    const copies = await restrictedCopies(prisma as never, 't1', 'u1', ['s1']);
    expect(copies).toEqual([
      {
        dataClass: 'clinical_history',
        records: 4,
        reason: expect.stringContaining('kept under restriction'),
      },
    ]);
    expect(prisma.security_audit_events.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 't1',
          user_id: 'u1',
          event_type: 'data_erasure_completed',
        },
        select: { id: true, metadata: true },
      }),
    );
    expect(prisma.clinic_visits.count).toHaveBeenCalledWith({
      where: {
        tenant_id: 't1',
        student_id: { in: ['s1'] },
        restricted_at: { not: null },
      },
    });
  });

  it('lists nothing when nothing is held restricted', async () => {
    const prisma = prismaWith([
      { rights_case_id: 'c1', erasure_counts: counts(0) },
    ]);
    await expect(
      restrictedCopies(prisma as never, 't1', 'u1', []),
    ).resolves.toEqual([]);
  });

  it('fails closed on an unreadable completion record', async () => {
    const prisma = prismaWith([{ rights_case_id: 'c1', erasure_counts: {} }]);
    await expect(
      restrictedCopies(prisma as never, 't1', 'u1', []),
    ).rejects.toThrow('The recorded erasure outcome is unreadable');
  });
});

describe('describeRestrictedCopies', () => {
  it('names class and count only', () => {
    expect(
      describeRestrictedCopies([{ dataClass: 'clinical_history', records: 3 }]),
    ).toBe('restricted clinical_history(3)');
    expect(describeRestrictedCopies([])).toBe('restricted none');
  });
});
