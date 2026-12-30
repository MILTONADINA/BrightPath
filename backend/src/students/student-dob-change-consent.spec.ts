import type { PrismaService } from '../prisma/prisma.service';
import type { UpdateStudentDto } from './dto/update-student.dto';
import { updateActiveStudentAtomically } from './student-atomic-update.helper';
import { ErrorCode } from '../common/errors/error-codes';

/**
 * students-8 (INV-TRUTH-036 + the child-consent policy): a date-of-birth change
 * follows the tenant policy exactly as collection does, and is audited with a
 * reason. NEW-CLAUSE: a change to a personal field that decides a statutory
 * protection class MUST pass the same policy gate collection passes.
 */
const T = 'tenant-1';
const SCHOOL = 'school-a';
const scope = { tenantWide: false, organizationIds: [SCHOOL] };
const OLD_DOB = new Date('2000-03-04T00:00:00.000Z');
const MINOR_DOB = '2021-01-15';

interface World {
  policy?: Record<string, unknown>;
  guardians: Array<Record<string, unknown>>;
  consents: Array<Record<string, unknown>>;
}

function build(world: World) {
  const student = {
    id: 'stu-a',
    organization_id: SCHOOL,
    date_of_birth: OLD_DOB,
  };
  const updateManyAndReturn = jest.fn().mockResolvedValue([student]);
  const auditCreate = jest.fn().mockResolvedValue({});
  const client: Record<string, unknown> = {
    profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    tenant_settings: {
      findFirst: jest
        .fn()
        .mockResolvedValue(world.policy ? { settings: world.policy } : null),
    },
    students: {
      findFirst: jest.fn().mockResolvedValue(student),
      updateManyAndReturn,
    },
    student_guardians: {
      findMany: jest
        .fn()
        .mockResolvedValue(world.guardians.map((guardians) => ({ guardians }))),
    },
    parental_consents: {
      findFirst: jest.fn(
        async (a: { where: Record<string, unknown> }) =>
          world.consents.find((c) =>
            Object.entries(a.where).every(([k, v]) => c[k] === v),
          ) ?? null,
      ),
    },
    audit_logs: { create: auditCreate },
  };
  client.$transaction = (fn: (tx: unknown) => unknown) => fn(client);
  const patch = (dto: UpdateStudentDto) =>
    updateActiveStudentAtomically(
      client as never as PrismaService,
      'stu-a',
      dto,
      'admin-1',
      scope,
    );
  return { patch, updateManyAndReturn, auditCreate };
}

const guardian = {
  first_name: 'Kwame',
  last_name: 'Owusu',
  phone_primary: '+233200000000',
  email: 'k@example.com',
};
const enabled = (extra: Record<string, unknown> = {}) => ({
  enabled: true,
  minor_age_threshold: 13,
  ...extra,
});

describe('students-8: PATCH date_of_birth follows the child-consent policy', () => {
  it('refuses a changed date of birth that carries no reason, writing nothing', async () => {
    const w = build({ guardians: [], consents: [] });
    await expect(w.patch({ date_of_birth: MINOR_DOB })).rejects.toMatchObject({
      code: ErrorCode.VALIDATION_FIELD_REQUIRED,
    });
    expect(w.updateManyAndReturn).not.toHaveBeenCalled();
  });

  it('refuses a new minor date of birth when the policy needs a guardian the student lacks', async () => {
    const w = build({ policy: enabled(), guardians: [], consents: [] });
    await expect(
      w.patch({ date_of_birth: MINOR_DOB, date_of_birth_change_reason: 'fix' }),
    ).rejects.toMatchObject({
      code: ErrorCode.STUDENT_MINOR_GUARDIAN_REQUIRED,
    });
    expect(w.updateManyAndReturn).not.toHaveBeenCalled();
  });

  it('under verifiable parental consent refuses a minor date of birth with no cited consent', async () => {
    const w = build({
      policy: enabled({ consent_basis: 'verifiable_parental_consent' }),
      guardians: [guardian],
      consents: [],
    });
    await expect(
      w.patch({ date_of_birth: MINOR_DOB, date_of_birth_change_reason: 'fix' }),
    ).rejects.toMatchObject({ code: ErrorCode.STUDENT_MINOR_CONSENT_REQUIRED });
    expect(w.updateManyAndReturn).not.toHaveBeenCalled();
  });

  it("refuses a cited consent that is another student's, ungranted or of another tenant", async () => {
    const base = {
      consent_type: 'verifiable_parental_consent',
      id: 'c-1',
      tenant_id: T,
      student_id: 'stu-a',
      granted: true,
    };
    for (const bad of [
      { student_id: 'stu-other' },
      { granted: false },
      { tenant_id: 'tenant-2' },
    ]) {
      const w = build({
        policy: enabled({ consent_basis: 'verifiable_parental_consent' }),
        guardians: [guardian],
        consents: [{ ...base, ...bad }],
      });
      await expect(
        w.patch({
          date_of_birth: MINOR_DOB,
          date_of_birth_change_reason: 'fix',
          parental_consent_id: 'c-1',
        }),
      ).rejects.toMatchObject({
        code: ErrorCode.STUDENT_MINOR_CONSENT_REQUIRED,
      });
    }
  });

  it('accepts a cited granted consent and audits reason and consent id, not the dates', async () => {
    const w = build({
      policy: enabled({ consent_basis: 'verifiable_parental_consent' }),
      guardians: [guardian],
      consents: [
        {
          id: 'c-1',
          tenant_id: T,
          student_id: 'stu-a',
          consent_type: 'verifiable_parental_consent',
          granted: true,
        },
      ],
    });
    await w.patch({
      date_of_birth: MINOR_DOB,
      date_of_birth_change_reason: 'birth certificate corrected',
      parental_consent_id: 'c-1',
    });
    const data = w.updateManyAndReturn.mock.calls[0][0].data;
    expect(data).not.toHaveProperty('parental_consent_id');
    expect(data).not.toHaveProperty('date_of_birth_change_reason');
    const audit = w.auditCreate.mock.calls[0][0].data;
    expect(audit.changes).toEqual({
      fields: ['date_of_birth'],
      date_of_birth_change: {
        reason: 'birth certificate corrected',
        parental_consent_id: 'c-1',
        consent_basis: 'verifiable_parental_consent',
      },
    });
    expect(JSON.stringify(audit.changes)).not.toContain(MINOR_DOB);
  });

  it('positive control: a disabled policy allows the change with its reason, audited', async () => {
    const w = build({ guardians: [], consents: [] });
    await w.patch({
      date_of_birth: MINOR_DOB,
      date_of_birth_change_reason: 'typo',
    });
    expect(w.updateManyAndReturn).toHaveBeenCalledTimes(1);
    expect(w.auditCreate.mock.calls[0][0].data.changes).toMatchObject({
      date_of_birth_change: { reason: 'typo' },
    });
  });

  it('positive control: an unchanged date of birth needs no reason and is not rewritten', async () => {
    const w = build({ policy: enabled(), guardians: [], consents: [] });
    await w.patch({ date_of_birth: '2000-03-04', gender: 'female' });
    const data = w.updateManyAndReturn.mock.calls[0][0].data;
    expect(data).not.toHaveProperty('date_of_birth');
    expect(w.auditCreate.mock.calls[0][0].data.changes).toEqual({
      fields: ['gender'],
    });
  });

  it('positive control: a new adult date of birth passes an enabled policy', async () => {
    const w = build({ policy: enabled(), guardians: [], consents: [] });
    await w.patch({
      date_of_birth: '1990-01-01',
      date_of_birth_change_reason: 'fix',
    });
    expect(w.updateManyAndReturn).toHaveBeenCalledTimes(1);
  });
});
