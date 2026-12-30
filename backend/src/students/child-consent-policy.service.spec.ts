import { ChildConsentPolicyService } from './child-consent-policy.service';
import { CreateStudentDto } from './dto/create-student.dto';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';

/** A date `years` ago from now (YYYY-MM-DD), nudged 1 month back to avoid
 *  birthday-edge flakiness. */
function dobYearsAgo(years: number): string {
  const d = new Date();
  d.setFullYear(d.getFullYear() - years);
  d.setMonth(d.getMonth() - 1);
  return d.toISOString().slice(0, 10);
}

const baseStudent = (over: Partial<CreateStudentDto> = {}): CreateStudentDto =>
  ({
    first_name: 'Ama',
    last_name: 'Owusu',
    admission_number: 'ADM-1',
    date_of_birth: dobYearsAgo(8),
    gender: 'female',
    enrollment_date: '2026-01-10',
    ...over,
  }) as CreateStudentDto;

const guardianFields = {
  guardian_first_name: 'Kwame',
  guardian_last_name: 'Owusu',
  guardian_phone: '+233200000000',
  guardian_email: 'kwame@example.com',
};

describe('ChildConsentPolicyService', () => {
  let prisma: any;
  let service: ChildConsentPolicyService;

  beforeEach(() => {
    prisma = {
      tenant_settings: { findFirst: jest.fn().mockResolvedValue(null) },
      $executeRaw: jest.fn().mockResolvedValue(1),
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    // The interactive transaction runs its callback on the same client.
    prisma.$transaction = (fn: (tx: unknown) => unknown) => fn(prisma);
    service = new ChildConsentPolicyService(prisma);
  });

  // ---- getPolicy ----
  describe('getPolicy', () => {
    it('defaults to disabled + COPPA threshold when no row exists', async () => {
      const p = await service.getPolicy('t1');
      expect(p).toEqual({
        enabled: false,
        minorAgeThreshold: 13,
        consentBasis: 'school_authorization',
        requireGuardianForMinor: true,
      });
    });

    it('parses + clamps stored settings', async () => {
      prisma.tenant_settings.findFirst.mockResolvedValue({
        settings: {
          enabled: true,
          minor_age_threshold: 99, // clamped to 21
          consent_basis: 'verifiable_parental_consent',
          require_guardian_for_minor: false,
        },
      });
      const p = await service.getPolicy('t1');
      expect(p).toEqual({
        enabled: true,
        minorAgeThreshold: 21,
        consentBasis: 'verifiable_parental_consent',
        requireGuardianForMinor: false,
      });
    });

    it('falls back to threshold 13 for a non-numeric value', async () => {
      prisma.tenant_settings.findFirst.mockResolvedValue({
        settings: { enabled: true, minor_age_threshold: 'abc' },
      });
      expect((await service.getPolicy('t1')).minorAgeThreshold).toBe(13);
    });

    it('reads through the supplied transaction client during student creation', async () => {
      const tx = {
        tenant_settings: {
          findFirst: jest.fn().mockResolvedValue({
            settings: { enabled: true, minor_age_threshold: 16 },
          }),
        },
      };

      await expect(service.getPolicy('t1', tx as any)).resolves.toMatchObject({
        enabled: true,
        minorAgeThreshold: 16,
      });
      expect(tx.tenant_settings.findFirst).toHaveBeenCalledWith({
        where: {
          tenant_id: 't1',
          setting_category: 'child_consent_policy',
        },
        select: { settings: true },
      });
      expect(prisma.tenant_settings.findFirst).not.toHaveBeenCalled();
    });
  });

  // ---- assessMinor ----
  describe('assessMinor', () => {
    const policy = { ...{ enabled: true, minorAgeThreshold: 13 } } as any;
    it('flags a child under the threshold as a minor', () => {
      const r = service.assessMinor(dobYearsAgo(8), policy);
      expect(r.isMinor).toBe(true);
      expect(r.age).toBe(8);
    });
    it('treats someone at/over the threshold as not a minor', () => {
      expect(service.assessMinor(dobYearsAgo(13), policy).isMinor).toBe(false);
      expect(service.assessMinor(dobYearsAgo(20), policy).isMinor).toBe(false);
    });
    it('returns not-minor for an unparseable DOB', () => {
      const r = service.assessMinor('not-a-date', policy);
      expect(r.isMinor).toBe(false);
      expect(Number.isNaN(r.age)).toBe(true);
    });
    it('drops a year when the birthday is still ahead this UTC month', () => {
      // A fixed clock: the former version derived the birthday from today's
      // date and picked YESTERDAY on the 28th of a month, so it failed on
      // every 28th (age 10, not 9).
      jest.useFakeTimers({ now: new Date('2026-06-10T12:00:00.000Z') });
      try {
        const ahead = service.assessMinor('2016-06-11', {
          ...policy,
          minorAgeThreshold: 10,
        });
        expect(ahead.age).toBe(9);
        expect(ahead.isMinor).toBe(true);
        // The birthday itself, and the day after it, count the full year.
        const today = service.assessMinor('2016-06-10', {
          ...policy,
          minorAgeThreshold: 10,
        });
        expect(today.age).toBe(10);
        expect(today.isMinor).toBe(false);
      } finally {
        jest.useRealTimers();
      }
    });
  });

  // ---- enforceAtCreation ----
  describe('enforceAtCreation', () => {
    const enabled = {
      enabled: true,
      minorAgeThreshold: 13,
      consentBasis: 'school_authorization' as const,
      requireGuardianForMinor: true,
    };

    it('does nothing when the policy is disabled (back-compat)', () => {
      const disabled = { ...enabled, enabled: false };
      expect(() =>
        service.enforceAtCreation(baseStudent(), disabled),
      ).not.toThrow();
    });

    it('does nothing for a non-minor even when enabled', () => {
      expect(() =>
        service.enforceAtCreation(
          baseStudent({ date_of_birth: dobYearsAgo(20) }),
          enabled,
        ),
      ).not.toThrow();
    });

    it('blocks a minor with no guardian (GUARDIAN_REQUIRED)', () => {
      try {
        service.enforceAtCreation(baseStudent(), enabled);
        fail('should have thrown');
      } catch (e) {
        expect(e).toBeInstanceOf(DomainException);
        expect((e as DomainException).code).toBe(
          ErrorCode.STUDENT_MINOR_GUARDIAN_REQUIRED,
        );
      }
    });

    it('blocks a minor with a guardian name but no contact channel', () => {
      expect(() =>
        service.enforceAtCreation(
          baseStudent({
            guardian_first_name: 'Kwame',
            guardian_last_name: 'Owusu',
          }),
          enabled,
        ),
      ).toThrow(DomainException);
    });

    it('allows a minor with a full guardian on file', () => {
      const r = service.enforceAtCreation(baseStudent(guardianFields), enabled);
      expect(r.isMinor).toBe(true);
    });

    it('requires a contact channel under verifiable_parental_consent even when guardian rule is relaxed', () => {
      const policy = {
        ...enabled,
        consentBasis: 'verifiable_parental_consent' as const,
        requireGuardianForMinor: false,
      };
      try {
        service.enforceAtCreation(
          baseStudent({
            guardian_first_name: 'Kwame',
            guardian_last_name: 'Owusu',
          }),
          policy,
        );
        fail('should have thrown');
      } catch (e) {
        expect((e as DomainException).code).toBe(
          ErrorCode.STUDENT_MINOR_CONSENT_REQUIRED,
        );
      }
    });
  });

  // ---- updatePolicy ----
  describe('updatePolicy', () => {
    it('creates a settings row when none exists (ignoring undefined fields)', async () => {
      prisma.tenant_settings.findFirst.mockResolvedValue(null);
      prisma.tenant_settings.create = jest.fn().mockResolvedValue({});
      // getPolicy is called again at the end → return the created row
      prisma.tenant_settings.findFirst
        .mockResolvedValueOnce(null) // inside updatePolicy
        .mockResolvedValueOnce({ settings: { enabled: true } }); // getPolicy
      await service.updatePolicy(
        't1',
        {
          enabled: true,
          consent_basis: undefined,
        },
        'admin-1',
      );
      const data = prisma.tenant_settings.create.mock.calls[0][0].data;
      expect(data.setting_category).toBe('child_consent_policy');
      expect(data.settings).toEqual({ enabled: true }); // undefined dropped
    });

    // Locking test: a concurrent save editing a DIFFERENT policy key (e.g.
    // minor_age_threshold) must survive an `enabled` update. The fix merges ONLY
    // the changed key atomically (jsonb `||` via $executeRaw) instead of writing
    // the whole stale-read `settings` blob back with tenant_settings.update.
    // This FAILS against the old code, which called tenant_settings.update.
    it('merges ONLY the changed key atomically over an existing row', async () => {
      prisma.tenant_settings.update = jest.fn().mockResolvedValue({});
      prisma.tenant_settings.findFirst
        .mockResolvedValueOnce({ id: 'row-1' })
        .mockResolvedValueOnce({
          settings: { enabled: true, minor_age_threshold: 13 },
        });
      await service.updatePolicy('t1', { enabled: true }, 'admin-1');

      expect(prisma.tenant_settings.update).not.toHaveBeenCalled();
      expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
      const sql = prisma.$executeRaw.mock.calls[0][0] as {
        sql: string;
        values: unknown[];
      };
      expect(sql.sql).toContain('||');
      expect(sql.sql).toContain('tenant_settings');
      // Only `enabled` is bound — minor_age_threshold (a concurrent writer's
      // key) is absent from this statement, so it cannot be clobbered.
      expect(sql.values).toContain(JSON.stringify({ enabled: true }));
      expect(sql.values).toContain('row-1');
      expect(sql.values).toContain('t1');
    });
  });

  // ---- recordConsent ----
  describe('recordConsent', () => {
    it('writes a granted basis row with parent_id null', async () => {
      const tx = { parental_consents: { create: jest.fn() } } as any;
      await service.recordConsent(tx, {
        tenantId: 't1',
        studentId: 's1',
        policy: {
          enabled: true,
          minorAgeThreshold: 13,
          consentBasis: 'school_authorization',
          requireGuardianForMinor: true,
        },
        age: 8,
        recordedBy: 'user-1',
      });
      const data = tx.parental_consents.create.mock.calls[0][0].data;
      expect(data).toMatchObject({
        tenant_id: 't1',
        student_id: 's1',
        parent_id: null,
        consent_type: 'school_authorization',
        granted: true,
      });
      expect(JSON.parse(data.notes)).toMatchObject({
        basis: 'school_authorization',
        age_at_enrollment: 8,
        recorded_by: 'user-1',
        source: 'student_creation',
        status: 'granted',
      });
    });

    it('creates a pending request rather than granting verifiable consent from contact data', async () => {
      const tx = { parental_consents: { create: jest.fn() } } as any;
      await service.recordConsent(tx, {
        tenantId: 'tenant-consent',
        studentId: 'student-pending',
        policy: {
          enabled: true,
          minorAgeThreshold: 13,
          consentBasis: 'verifiable_parental_consent',
          requireGuardianForMinor: true,
        },
        age: 9,
        recordedBy: 'staff-1',
      });

      const data = tx.parental_consents.create.mock.calls[0][0].data;
      expect(data).toEqual(
        expect.objectContaining({
          tenant_id: 'tenant-consent',
          student_id: 'student-pending',
          consent_type: 'verifiable_parental_consent',
          granted: false,
          granted_at: null,
        }),
      );
      expect(JSON.parse(data.notes).status).toBe('pending_verification');
    });
  });
});
