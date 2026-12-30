import { SchoolSignupService } from './school-signup.service';
import { SchoolSignupPracticeGuard } from './school-signup-practice.guard';
import {
  assertSchoolSignupInput,
  normalizeSchoolName,
} from './school-signup-input.helper';
import { schoolInput, SignupFake } from './school-signup.spec-helper';

function setup() {
  const fake = new SignupFake();
  const identity = {
    confirmedEmail: jest.fn((_tx, subject: string) =>
      Promise.resolve(fake.emails.get(subject) ?? null),
    ),
  };
  const admission = new SchoolSignupPracticeGuard(() => ({
    kind: 'PRACTICE',
    candidateEnabled: true,
  }));
  const service = new SchoolSignupService(
    fake,
    identity,
    fake.trial,
    admission,
  );
  return { fake, identity, service };
}

describe('verified founder transaction', () => {
  it('creates school, membership, scoped grant and trial together; replay changes nothing', async () => {
    const { fake, service } = setup();
    const result = await service.create('founder-a', 'idem-0001', schoolInput);
    expect(result.trialEndsAt).toBe('2027-01-21T12:00:00.000Z');
    expect(fake.committed).toEqual([
      'school:tenant-1',
      'member:founder-a:tenant-1',
      'grant:founder-a:tenant-1',
      'trial:tenant-1',
    ]);
    expect(await service.create('founder-a', 'idem-0001', schoolInput)).toEqual(
      result,
    );
    expect(fake.facts).toHaveLength(1);
    await expect(
      service.create('founder-a', 'idem-0001', {
        ...schoolInput,
        expected_student_count: 81,
      }),
    ).rejects.toThrow('SCHOOL_SIGNUP_INTENT_CHANGED');
  });
  it('requires a currently confirmed session subject, including replay', async () => {
    const { fake, service } = setup();
    await expect(
      service.create('stranger', 'idem-0001', schoolInput),
    ).rejects.toThrow('SCHOOL_SIGNUP_CONFIRMED_PERSON_REQUIRED');
    expect(fake.committed).toEqual([]);
    await service.create('founder-a', 'idem-0001', schoolInput);
    fake.emails.delete('founder-a');
    await expect(
      service.create('founder-a', 'idem-0001', schoolInput),
    ).rejects.toThrow('SCHOOL_SIGNUP_CONFIRMED_PERSON_REQUIRED');
  });
  it.each(['create', 'membership', 'grant', 'trial', 'finish'])(
    'rolls back %s failure and retries coherently',
    async (step) => {
      const { fake, service } = setup();
      fake.failAt = step;
      await expect(
        service.create('founder-a', 'idem-0001', schoolInput),
      ).rejects.toThrow(`injected:${step}`);
      expect(fake.committed).toEqual([]);
      expect(fake.facts).toEqual([]);
      fake.failAt = '';
      const result = await service.create(
        'founder-a',
        'idem-0001',
        schoolInput,
      );
      expect(fake.committed).toHaveLength(4);
      expect(fake.facts[0].result).toEqual(result);
    },
  );
  it('recovers lost commit acknowledgement by own-subject replay', async () => {
    const { fake, service } = setup();
    fake.loseAcknowledgement = true;
    await expect(
      service.create('founder-a', 'idem-0001', schoolInput),
    ).rejects.toThrow('commit acknowledgement lost');
    const result = await service.create('founder-a', 'idem-0001', schoolInput);
    expect(result).toEqual(fake.facts[0].result);
    expect(fake.committed).toHaveLength(4);
  });
  it('refuses the same school submitted again by the same founder or owner email with its own code', async () => {
    const { fake, service } = setup();
    await service.create('founder-a', 'idem-0001', schoolInput);
    fake.policy = {
      ...fake.policy,
      maxSchoolsPerPerson: 5,
      maxSchoolsPerEmail: 5,
    };
    await expect(
      service.create('founder-a', 'idem-0002', {
        ...schoolInput,
        name: '  FOUNDERS   School ',
      }),
    ).rejects.toThrow('SCHOOL_SIGNUP_DUPLICATE_SCHOOL');
    fake.emails.set('founder-b', 'a@example.test');
    await expect(
      service.create('founder-b', 'idem-0001', schoolInput),
    ).rejects.toThrow('SCHOOL_SIGNUP_DUPLICATE_SCHOOL');
    expect(fake.facts).toHaveLength(1);
    expect(fake.committed.filter((w) => w.startsWith('school:'))).toHaveLength(
      1,
    );
  });
  it('requires recorded decision for a second school and flags same normalized name/country', async () => {
    const { fake, service } = setup();
    await service.create('founder-a', 'idem-0001', schoolInput);
    await expect(
      service.create('founder-a', 'idem-0002', {
        ...schoolInput,
        name: 'Another School',
      }),
    ).rejects.toThrow('SCHOOL_SIGNUP_OPERATOR_DECISION_REQUIRED');
    fake.decisions.add('founder-a:idem-0002');
    const result = await service.create('founder-a', 'idem-0002', {
      ...schoolInput,
      name: '  FOUNDERS   School ',
    });
    expect(result.duplicateReviewRequired).toBe(true);
    expect(fake.facts).toHaveLength(2);
    expect(fake.facts[0].result.tenantId).not.toBe(result.tenantId);
  });
  it('enforces verified-email quota across distinct subjects', async () => {
    const { fake, service } = setup();
    fake.emails.set('founder-b', 'a@example.test');
    await service.create('founder-a', 'idem-0001', schoolInput);
    await expect(
      service.create('founder-b', 'idem-0001', {
        ...schoolInput,
        name: 'Another School',
      }),
    ).rejects.toThrow('SCHOOL_SIGNUP_OPERATOR_DECISION_REQUIRED');
  });
  it('two founders interleave with private transaction writes and exact trial handoff', async () => {
    const { fake, service } = setup();
    const trial = jest.spyOn(fake.trial, 'open');
    let firstArrived = () => {};
    let continueFirst = () => {};
    const first = new Promise<void>((resolve) => {
      firstArrived = resolve;
    });
    const resume = new Promise<void>((resolve) => {
      continueFirst = resolve;
    });
    fake.beforeTrial = async () => {
      firstArrived();
      await resume;
    };
    const a = service.create('founder-a', 'idem-0001', schoolInput);
    await first;
    expect(fake.committed).toEqual([]);
    fake.beforeTrial = () => Promise.resolve();
    const b = await service.create('founder-b', 'idem-0001', {
      ...schoolInput,
      name: 'Other School',
      country_code: 'UG',
      topology: 'group',
      expected_student_count: 25,
    });
    expect(fake.committed.every((row) => !row.includes('founder-a'))).toBe(
      true,
    );
    continueFirst();
    const schoolA = await a;
    expect(schoolA.tenantId).not.toBe(b.tenantId);
    expect(trial.mock.calls[0][1]).toStrictEqual({
      signupId: schoolA.signupId,
      tenantId: schoolA.tenantId,
      rootOrganizationId: schoolA.rootOrganizationId,
      organizationId: schoolA.organizationId,
      schoolId: schoolA.schoolId,
      duplicateReviewRequired: false,
      founderSubject: 'founder-a',
      verifiedEmail: 'a@example.test',
      countryCode: 'KE',
      expectedStudentCount: 80,
      operatorDecisionId: null,
    });
    expect(trial.mock.calls[1][1]).toStrictEqual({
      signupId: b.signupId,
      tenantId: b.tenantId,
      rootOrganizationId: b.rootOrganizationId,
      organizationId: b.organizationId,
      schoolId: b.schoolId,
      founderSubject: 'founder-b',
      verifiedEmail: 'b@example.test',
      countryCode: 'UG',
      expectedStudentCount: 25,
      duplicateReviewRequired: false,
      operatorDecisionId: null,
    });
    expect(fake.facts.find((f) => f.subject === 'founder-a')?.result).toEqual(
      schoolA,
    );
    expect(fake.facts.find((f) => f.subject === 'founder-b')?.result).toEqual(
      b,
    );
  });
  it('concurrent same-person requests cannot bypass replay or the one-school rule', async () => {
    const { fake, service } = setup();
    const results = await Promise.all([
      service.create('founder-a', 'idem-0001', schoolInput),
      service.create('founder-a', 'idem-0001', schoolInput),
    ]);
    expect(results[0]).toEqual(results[1]);
    expect(fake.facts).toHaveLength(1);
    await expect(
      Promise.all([
        service.create('founder-a', 'idem-0002', {
          ...schoolInput,
          name: 'Second School',
        }),
        service.create('founder-a', 'idem-0003', {
          ...schoolInput,
          name: 'Third School',
        }),
      ]),
    ).rejects.toThrow('SCHOOL_SIGNUP_OPERATOR_DECISION_REQUIRED');
    expect(fake.facts).toHaveLength(1);
  });
  it.each([new Date('invalid'), new Date('2026-12-21T12:00:00Z')])(
    'rejects invalid/non-positive trial windows',
    async (endsAt) => {
      const { fake, service } = setup();
      jest.spyOn(fake.trial, 'open').mockResolvedValue({
        startsAt: new Date('2026-12-22T12:00:00Z'),
        endsAt,
      });
      await expect(
        service.create('founder-a', 'idem-0001', schoolInput),
      ).rejects.toThrow('SCHOOL_SIGNUP_TRIAL_WINDOW_INVALID');
      expect(fake.committed).toEqual([]);
    },
  );
  it('rejects an invalid start time', async () => {
    const { fake, service } = setup();
    jest.spyOn(fake.trial, 'open').mockResolvedValue({
      startsAt: new Date('invalid'),
      endsAt: new Date('2027-01-21T12:00:00Z'),
    });
    await expect(
      service.create('founder-a', 'idem-0001', schoolInput),
    ).rejects.toThrow('SCHOOL_SIGNUP_TRIAL_WINDOW_INVALID');
  });
});

describe('closed input and practice admission', () => {
  it.each([
    { ...schoolInput, tenant_id: 'tenant-b' },
    { ...schoolInput, role: 'platform_operator' },
    { ...schoolInput, name: '' },
    { ...schoolInput, name: 'a'.repeat(256) },
    { ...schoolInput, name: 'A\u0000B' },
    { ...schoolInput, country_code: 'ke' },
    { ...schoolInput, expected_student_count: -1 },
    { ...schoolInput, expected_student_count: 1.5 },
    { ...schoolInput, expected_student_count: 2147483648 },
  ])('refuses malformed or privilege-bearing description', (input) => {
    expect(() => assertSchoolSignupInput(input, 'idem-0001')).toThrow(
      'SCHOOL_SIGNUP_INPUT_INVALID',
    );
  });
  it('rejects missing input and malformed idempotency keys; normalizes flags without stripping accents', () => {
    expect(() =>
      assertSchoolSignupInput(JSON.parse('null'), 'idem-0001'),
    ).toThrow();
    expect(() =>
      assertSchoolSignupInput(schoolInput, 'key with spaces'),
    ).toThrow();
    expect(normalizeSchoolName(' ÉCOLE　 School ')).toBe('école school');
  });
  it.each([
    { kind: 'RELEASE', candidateEnabled: true },
    { kind: 'PRACTICE', candidateEnabled: false },
  ])('refuses non-admitted runtime before persistence', async (runtime) => {
    const { fake } = setup();
    const work = jest.spyOn(fake, 'transaction');
    const service = new SchoolSignupService(
      fake,
      { confirmedEmail: () => Promise.resolve('a@example.test') },
      fake.trial,
      new SchoolSignupPracticeGuard(() => runtime),
    );
    await expect(
      service.create('founder-a', 'idem-0001', schoolInput),
    ).rejects.toThrow('SCHOOL_SIGNUP_NOT_ADMITTED');
    expect(work).not.toHaveBeenCalled();
  });
});
