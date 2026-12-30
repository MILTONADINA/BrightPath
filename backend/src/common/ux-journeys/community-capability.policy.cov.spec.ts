import {
  evaluateParticipation,
  implicitEnrolments,
  isCurrentConsent,
  redactContactRow,
} from './community-capability.policy';

const person = { personId: 'person-1', graduated: false, guardian: false };
const consent = {
  personId: 'person-1',
  purpose: 'directory' as const,
  lawfulBasis: 'consent',
  grantedAtMs: 10,
};

describe('community capability edges', () => {
  it('refuses consent that starts in the future, was withdrawn, or has expired', () => {
    expect(isCurrentConsent({ ...consent, grantedAtMs: 50 }, 10)).toBe(false);
    expect(isCurrentConsent({ ...consent, withdrawnAtMs: 5 }, 10)).toBe(false);
    expect(isCurrentConsent({ ...consent, expiresAtMs: 10 }, 10)).toBe(false);
  });

  it('refuses participation with a blank lawful basis or no resource authority', () => {
    expect(
      evaluateParticipation(
        person,
        'directory',
        [{ ...consent, lawfulBasis: '  ' }],
        true,
        20,
      ),
    ).toEqual({ allowed: false, refusal: 'no_lawful_basis' });
    expect(
      evaluateParticipation(person, 'directory', [consent], false, 20),
    ).toEqual({ allowed: false, refusal: 'no_resource_authority' });
  });

  it('drops phone-like fields and names a listing without directory consent', () => {
    expect(redactContactRow({ name: 'Ada', phone: '1', note: 'ok' })).toEqual({
      name: 'Ada',
      note: 'ok',
    });
    expect(implicitEnrolments(['person-1', 'person-2'], [consent], 20)).toEqual(
      ['person-2'],
    );
  });
});
