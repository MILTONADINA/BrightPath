import { validateJourneyStudy } from './journey-study.validator';

function valid(): Record<string, any> {
  return {
    journey: 'TEACHER',
    consent_ref: 'CONSENT-2026-11',
    triggered_spec_changes: [
      {
        ref: 'SPEC-1',
        kind: 'SPECIFICATION',
        reviewed_at: '2026-11-02T00:00:00Z',
      },
    ],
    observations: [
      {
        id: 'o1',
        participant_ref: 'T07',
        text: 'Marked attendance in under a minute.',
        contradicts_specification: false,
      },
    ],
    failures: [],
  };
}
const verdict = (fn: (s: Record<string, any>) => void) => {
  const s = valid();
  fn(s);
  return validateJourneyStudy(s);
};
const reasons = (fn: (s: Record<string, any>) => void) => [
  ...verdict(fn).reasons,
];

describe('validateJourneyStudy', () => {
  it('accepts a consent-safe, de-identified study with recorded failures', () => {
    expect(validateJourneyStudy(valid())).toEqual({ valid: true, reasons: [] });
    expect(
      verdict(
        (s) =>
          (s.failures = [
            {
              observation_id: 'o1',
              description: 'Lost signal mid-save',
              recovered: true,
            },
          ]),
      ).valid,
    ).toBe(true);
  });
  it('returns frozen verdicts', () => {
    const v = validateJourneyStudy(valid());
    expect(Object.isFrozen(v)).toBe(true);
    expect(Object.isFrozen(v.reasons)).toBe(true);
  });
  it.each([null, undefined, 'x', 5, []])(
    'refuses a non-object study %p',
    (input) => {
      expect(validateJourneyStudy(input)).toEqual({
        valid: false,
        reasons: ['STUDY_NOT_AN_OBJECT'],
      });
    },
  );

  it('requires a known journey and a consent reference', () => {
    expect(reasons((s) => (s.journey = 'PRINCIPAL'))).toContain(
      'JOURNEY_UNKNOWN',
    );
    expect(reasons((s) => delete s.consent_ref)).toContain(
      'CONSENT_REF_MISSING',
    );
    expect(reasons((s) => (s.consent_ref = '  '))).toContain(
      'CONSENT_REF_MISSING',
    );
  });
  it('requires observations', () => {
    expect(reasons((s) => (s.observations = []))).toContain(
      'OBSERVATIONS_MISSING',
    );
    expect(reasons((s) => delete s.observations)).toContain(
      'OBSERVATIONS_MISSING',
    );
  });
  it.each<[string, (o: Record<string, any>) => void]>([
    ['not an object', () => undefined],
    ['no id', (o) => delete o.id],
    ['no text', (o) => (o.text = '')],
    [
      'non-boolean contradiction flag',
      (o) => (o.contradicts_specification = 'no'),
    ],
  ])('refuses a malformed observation: %s', (name, mutate) => {
    const r = reasons((s) => {
      if (name === 'not an object') s.observations = ['oops'];
      else mutate(s.observations[0]);
    });
    expect(r).toContain('OBSERVATION_MALFORMED');
  });
  it('refuses duplicate observation ids', () => {
    expect(
      reasons((s) => s.observations.push({ ...s.observations[0] })),
    ).toContain('OBSERVATION_ID_DUPLICATE');
  });
  it.each(['Amina', 't07', 'TOOLONG-1', 'T-', '', undefined])(
    'requires a pseudonymous participant, not %p',
    (ref) => {
      expect(
        reasons((s) => (s.observations[0].participant_ref = ref)),
      ).toContain('PARTICIPANT_NOT_PSEUDONYMOUS');
    },
  );
  it.each(['T07', 'G-12', 'ADM-001'])('accepts pseudonym %s', (ref) => {
    expect(
      verdict((s) => (s.observations[0].participant_ref = ref)).valid,
    ).toBe(true);
  });
  it('refuses identifying fields on observations and failures', () => {
    expect(reasons((s) => (s.observations[0].email = 'x'))).toContain(
      'IDENTIFYING_FIELD_PRESENT',
    );
    expect(reasons((s) => (s.observations[0].national_id = '1'))).toContain(
      'IDENTIFYING_FIELD_PRESENT',
    );
    expect(
      reasons(
        (s) =>
          (s.failures = [
            {
              observation_id: 'o1',
              description: 'x',
              recovered: true,
              phone: '1',
            },
          ]),
      ),
    ).toContain('IDENTIFYING_FIELD_PRESENT');
  });
  it.each<[string, string, string]>([
    ['email', 'Contact amina@school.example for details', 'EMAIL_SHAPED_VALUE'],
    ['phone', 'Called +254 712 345 678 to confirm', 'PHONE_SHAPED_VALUE'],
    ['title and name', 'Mrs. Wanjiku refused to continue', 'NAME_SHAPED_VALUE'],
    ['named', 'a teacher named Otieno struggled', 'NAME_SHAPED_VALUE'],
    ['swahili honorific', 'Mwalimu Juma alisaidia', 'NAME_SHAPED_VALUE'],
  ])('flags %s-shaped free text', (_n, text, reason) => {
    expect(reasons((s) => (s.observations[0].text = text))).toContain(reason);
    expect(
      reasons(
        (s) =>
          (s.failures = [
            { observation_id: 'o1', description: text, recovered: false },
          ]),
      ),
    ).toContain(reason);
  });
  it('does not flag an ISO date as a phone number', () => {
    expect(
      verdict(
        (s) =>
          (s.observations[0].text =
            'Observed on 2026-11-12 at the front desk.'),
      ).valid,
    ).toBe(true);
  });

  describe('failures', () => {
    it('must be recorded as a list (an honest empty list is fine)', () => {
      expect(reasons((s) => delete s.failures)).toContain(
        'FAILURES_NOT_RECORDED',
      );
      expect(reasons((s) => (s.failures = 'none'))).toContain(
        'FAILURES_NOT_RECORDED',
      );
      expect(verdict((s) => (s.failures = [])).valid).toBe(true);
    });
    it.each<[string, any]>([
      ['not an object', 'x'],
      ['no observation id', { description: 'd', recovered: true }],
      ['no description', { observation_id: 'o1', recovered: true }],
      [
        'non-boolean recovered',
        { observation_id: 'o1', description: 'd', recovered: 'yes' },
      ],
    ])('refuses a malformed failure: %s', (_n, failure) => {
      expect(reasons((s) => (s.failures = [failure]))).toContain(
        'FAILURE_MALFORMED',
      );
    });
    it('refuses a failure that points at no observation', () => {
      expect(
        reasons(
          (s) =>
            (s.failures = [
              { observation_id: 'ghost', description: 'd', recovered: true },
            ]),
        ),
      ).toContain('FAILURE_REFERENCES_UNKNOWN_OBSERVATION');
    });
  });

  describe('spec changes and contradictions (specification first, UI second)', () => {
    const contradicting = (o: Record<string, any>) => ({
      id: 'o2',
      participant_ref: 'T08',
      text: 'The flow contradicts the written rule.',
      contradicts_specification: true,
      ...o,
    });
    it('malformed spec change lists and entries are refused', () => {
      expect(reasons((s) => delete s.triggered_spec_changes)).toContain(
        'SPEC_CHANGES_MALFORMED',
      );
      for (const bad of [
        'x',
        { ref: '', kind: 'SPECIFICATION', reviewed_at: '2026-11-02T00:00:00Z' },
        { ref: 'S', kind: 'OTHER', reviewed_at: '2026-11-02T00:00:00Z' },
        { ref: 'S', kind: 'SPECIFICATION', reviewed_at: 'never' },
      ]) {
        expect(reasons((s) => (s.triggered_spec_changes = [bad]))).toContain(
          'SPEC_CHANGES_MALFORMED',
        );
      }
    });
    it('a contradiction needs a reviewed spec change before anything else', () => {
      expect(reasons((s) => s.observations.push(contradicting({})))).toContain(
        'CONTRADICTION_WITHOUT_SPEC_CHANGE',
      );
      expect(
        reasons((s) =>
          s.observations.push(contradicting({ spec_change_ref: 'SPEC-9' })),
        ),
      ).toContain('SPEC_CHANGE_REF_UNKNOWN');
      expect(
        verdict((s) =>
          s.observations.push(contradicting({ spec_change_ref: 'SPEC-1' })),
        ).valid,
      ).toBe(true);
    });
    it('a UI change with no (or unknown) spec change is refused as UI-before-spec', () => {
      const ui = { ref: 'UI-1', changed_at: '2026-11-05T00:00:00Z' };
      expect(
        reasons((s) => s.observations.push(contradicting({ ui_change: ui }))),
      ).toContain('UI_CHANGE_BEFORE_SPEC_CHANGE');
      expect(
        reasons((s) =>
          s.observations.push(
            contradicting({ spec_change_ref: 'SPEC-9', ui_change: ui }),
          ),
        ),
      ).toEqual(
        expect.arrayContaining([
          'SPEC_CHANGE_REF_UNKNOWN',
          'UI_CHANGE_BEFORE_SPEC_CHANGE',
        ]),
      );
    });
    it('a UI change must come after the linked spec review', () => {
      const before = { ref: 'UI-1', changed_at: '2026-11-01T00:00:00Z' };
      const after = { ref: 'UI-1', changed_at: '2026-11-03T00:00:00Z' };
      expect(
        reasons((s) =>
          s.observations.push(
            contradicting({ spec_change_ref: 'SPEC-1', ui_change: before }),
          ),
        ),
      ).toContain('UI_CHANGE_BEFORE_SPEC_CHANGE');
      expect(
        verdict((s) =>
          s.observations.push(
            contradicting({ spec_change_ref: 'SPEC-1', ui_change: after }),
          ),
        ).valid,
      ).toBe(true);
    });
    it('a malformed UI change is refused', () => {
      for (const ui of [
        'x',
        { ref: '', changed_at: '2026-11-03T00:00:00Z' },
        { ref: 'UI', changed_at: 'soon' },
      ]) {
        expect(
          reasons(
            (s) =>
              (s.observations[0] = { ...s.observations[0], ui_change: ui }),
          ),
        ).toContain('UI_CHANGE_MALFORMED');
      }
    });
    it('a UI change on a non-contradicting observation is accepted when well formed', () => {
      expect(
        verdict(
          (s) =>
            (s.observations[0].ui_change = {
              ref: 'UI-1',
              changed_at: '2026-11-03T00:00:00Z',
            }),
        ).valid,
      ).toBe(true);
    });
  });
});
