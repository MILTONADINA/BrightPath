import { policyBodyValid } from './tertiary-policy-bodies.helper';
import { POLICY_BODIES } from './tertiary.spec-helper';
import type { TertiaryPolicyKind } from './tertiary-policy.helper';

const KINDS = Object.keys(POLICY_BODIES) as TertiaryPolicyKind[];
const ALUMNI = {
  purposes: ['convocation'],
  channels: ['email'],
  recipients: ['learner'],
  invitation_validity_days: 30,
};
const body = (kind: TertiaryPolicyKind): Record<string, unknown> =>
  kind === 'alumni_invitation' ? ALUMNI : { ...POLICY_BODIES[kind] };

describe('policyBodyValid', () => {
  it.each(KINDS)('accepts the approved %s body', (kind) => {
    expect(policyBodyValid(kind, body(kind))).toBe(true);
  });

  it('accepts the alumni_invitation body', () => {
    expect(policyBodyValid('alumni_invitation', ALUMNI)).toBe(true);
  });

  it.each([null, undefined, 'x', 5, [], [{}]])(
    'refuses a non-object body %p for every kind',
    (value) => {
      expect(Array.from(KINDS).length).toBeGreaterThan(0);
      for (const kind of KINDS)
        expect(policyBodyValid(kind, value)).toBe(false);
    },
  );

  it.each(KINDS)(
    'refuses an empty %s body (no defaults are supplied)',
    (kind) => {
      expect(policyBodyValid(kind, {})).toBe(false);
    },
  );

  it('refuses blank or over-long strings for authority kinds', () => {
    for (const kind of [
      'qualification',
      'grading',
      'fee',
      'accommodation',
      'examination',
    ] as const) {
      expect(
        policyBodyValid(kind, { authority: '  ', version_label: 'v' }),
      ).toBe(false);
      expect(
        policyBodyValid(kind, {
          authority: 'a',
          version_label: 'x'.repeat(201),
        }),
      ).toBe(false);
      expect(policyBodyValid(kind, { authority: 'a', version_label: 5 })).toBe(
        false,
      );
    }
  });

  describe('programme', () => {
    it('allows absent prerequisites but refuses an empty or non-string list', () => {
      const { prerequisites: _p, ...rest } = body('programme');
      expect(policyBodyValid('programme', rest)).toBe(true);
      expect(policyBodyValid('programme', { ...rest, prerequisites: [] })).toBe(
        false,
      );
      expect(
        policyBodyValid('programme', { ...rest, prerequisites: [1] }),
      ).toBe(false);
    });
    it('refuses non-positive or fractional windows', () => {
      for (const bad of [0, -1, 1.5, '3']) {
        expect(
          policyBodyValid('programme', {
            ...body('programme'),
            appeal_window_days: bad,
          }),
        ).toBe(false);
        expect(
          policyBodyValid('programme', {
            ...body('programme'),
            offer_validity_days: bad,
          }),
        ).toBe(false);
      }
    });
  });

  describe('waitlist', () => {
    it('refuses unknown rule, expiry action or non-positive minutes', () => {
      expect(
        policyBodyValid('waitlist', {
          ...body('waitlist'),
          priority_rule: 'random',
        }),
      ).toBe(false);
      expect(
        policyBodyValid('waitlist', {
          ...body('waitlist'),
          on_expiry: 'delete',
        }),
      ).toBe(false);
      expect(
        policyBodyValid('waitlist', {
          ...body('waitlist'),
          offer_expiry_minutes: 0,
        }),
      ).toBe(false);
      expect(
        policyBodyValid('waitlist', {
          ...body('waitlist'),
          priority_rule: 'application_order',
          on_expiry: 'withdraw',
        }),
      ).toBe(true);
    });
  });

  describe('standing', () => {
    it('refuses missing, empty, unknown-kind or malformed outcomes', () => {
      const b = body('standing');
      expect(policyBodyValid('standing', { ...b, outcomes: undefined })).toBe(
        false,
      );
      expect(policyBodyValid('standing', { ...b, outcomes: [] })).toBe(false);
      expect(policyBodyValid('standing', { ...b, outcomes: {} })).toBe(false);
      expect(
        policyBodyValid('standing', { ...b, outcomes: { EXPULSION: ['X'] } }),
      ).toBe(false);
      expect(
        policyBodyValid('standing', { ...b, outcomes: { STANDING: [] } }),
      ).toBe(false);
      expect(
        policyBodyValid('standing', { ...b, outcomes: { STANDING: ['A'] } }),
      ).toBe(true);
    });
    it('refuses a missing calculation version or non-positive intervals', () => {
      const b = body('standing');
      expect(
        policyBodyValid('standing', { ...b, calculation_version: '' }),
      ).toBe(false);
      expect(
        policyBodyValid('standing', { ...b, support_interval_days: 0 }),
      ).toBe(false);
      expect(
        policyBodyValid('standing', { ...b, appeal_window_days: -2 }),
      ).toBe(false);
    });
  });

  describe('deferral', () => {
    it('requires each consequence and positive windows', () => {
      const b = body('deferral');
      const c = b.consequences as Record<string, unknown>;
      expect(policyBodyValid('deferral', { ...b, consequences: 'x' })).toBe(
        false,
      );
      for (const key of ['academic', 'fee', 'access', 'return']) {
        expect(
          policyBodyValid('deferral', {
            ...b,
            consequences: { ...c, [key]: '' },
          }),
        ).toBe(false);
      }
      expect(policyBodyValid('deferral', { ...b, max_interval_days: 0 })).toBe(
        false,
      );
      expect(policyBodyValid('deferral', { ...b, appeal_window_days: 0 })).toBe(
        false,
      );
    });
  });

  describe('admission_number_format', () => {
    it('refuses bad namespace, year flag, pad or separator', () => {
      const b = body('admission_number_format');
      expect(
        policyBodyValid('admission_number_format', { ...b, namespace: 'abc' }),
      ).toBe(false);
      expect(
        policyBodyValid('admission_number_format', {
          ...b,
          namespace: 'A'.repeat(13),
        }),
      ).toBe(false);
      expect(
        policyBodyValid('admission_number_format', { ...b, namespace: 5 }),
      ).toBe(false);
      expect(
        policyBodyValid('admission_number_format', {
          ...b,
          include_year: 'yes',
        }),
      ).toBe(false);
      expect(
        policyBodyValid('admission_number_format', { ...b, sequence_pad: 0 }),
      ).toBe(false);
      expect(
        policyBodyValid('admission_number_format', { ...b, sequence_pad: 10 }),
      ).toBe(false);
      expect(
        policyBodyValid('admission_number_format', { ...b, sequence_pad: 2.5 }),
      ).toBe(false);
      expect(
        policyBodyValid('admission_number_format', { ...b, separator: '.' }),
      ).toBe(false);
      expect(
        policyBodyValid('admission_number_format', {
          ...b,
          separator: '-',
          sequence_pad: 9,
        }),
      ).toBe(true);
    });
  });

  describe('clearance', () => {
    it('requires kinds, window and impact', () => {
      const b = body('clearance');
      expect(policyBodyValid('clearance', { ...b, kinds: [] })).toBe(false);
      expect(
        policyBodyValid('clearance', { ...b, appeal_window_days: 0 }),
      ).toBe(false);
      expect(policyBodyValid('clearance', { ...b, minimum_impact: '' })).toBe(
        false,
      );
    });
  });

  describe('alumni_invitation', () => {
    it('requires every list and a positive validity', () => {
      for (const key of ['purposes', 'channels', 'recipients']) {
        expect(
          policyBodyValid('alumni_invitation', { ...ALUMNI, [key]: [] }),
        ).toBe(false);
      }
      expect(
        policyBodyValid('alumni_invitation', {
          ...ALUMNI,
          invitation_validity_days: 0,
        }),
      ).toBe(false);
    });
  });

  describe('award', () => {
    const b = () => body('award');
    it('requires a non-empty boundary array of records', () => {
      expect(policyBodyValid('award', { ...b(), boundaries: undefined })).toBe(
        false,
      );
      expect(policyBodyValid('award', { ...b(), boundaries: [] })).toBe(false);
      expect(policyBodyValid('award', { ...b(), boundaries: ['x'] })).toBe(
        false,
      );
    });
    it('requires class codes and decimal minimums', () => {
      const base = { class_code: 'PASS', min: '40' };
      expect(
        policyBodyValid('award', {
          ...b(),
          boundaries: [{ ...base, class_code: '' }],
        }),
      ).toBe(false);
      for (const min of [40, 'abc', '123456', '1.23456', '-1', '']) {
        expect(
          policyBodyValid('award', { ...b(), boundaries: [{ ...base, min }] }),
        ).toBe(false);
      }
    });
    it('requires strictly ascending boundaries', () => {
      const bounds = (...mins: string[]) =>
        mins.map((min, i) => ({ class_code: `C${i}`, min }));
      expect(
        policyBodyValid('award', { ...b(), boundaries: bounds('40', '40') }),
      ).toBe(false);
      expect(
        policyBodyValid('award', { ...b(), boundaries: bounds('50', '40') }),
      ).toBe(false);
      expect(
        policyBodyValid('award', { ...b(), boundaries: bounds('40', '40.5') }),
      ).toBe(true);
    });
    it('refuses unknown mode, treatment, bad decimals or blank versions', () => {
      expect(
        policyBodyValid('award', { ...b(), rounding_mode: 'banker' }),
      ).toBe(false);
      expect(
        policyBodyValid('award', { ...b(), repeat_treatment: 'first' }),
      ).toBe(false);
      expect(policyBodyValid('award', { ...b(), decimals: -1 })).toBe(false);
      expect(policyBodyValid('award', { ...b(), decimals: 5 })).toBe(false);
      expect(policyBodyValid('award', { ...b(), decimals: 1.5 })).toBe(false);
      expect(
        policyBodyValid('award', {
          ...b(),
          decimals: 0,
          rounding_mode: 'floor',
          repeat_treatment: 'best',
        }),
      ).toBe(true);
      expect(policyBodyValid('award', { ...b(), scale_version: '' })).toBe(
        false,
      );
      expect(policyBodyValid('award', { ...b(), rounding_version: '' })).toBe(
        false,
      );
    });
  });
});
