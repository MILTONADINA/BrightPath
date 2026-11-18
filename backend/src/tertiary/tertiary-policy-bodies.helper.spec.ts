import { policyBodyValid } from './tertiary-policy-bodies.helper';
import type { TertiaryPolicyKind } from './tertiary-policy.helper';
import { POLICY_BODIES } from './tertiary.spec-helper';

/**
 * FR-001: a policy body carries only institution-approved values; the shape
 * check supplies no default, so any missing or malformed field refuses.
 */
const KINDS = Object.keys(POLICY_BODIES) as TertiaryPolicyKind[];
const without = (kind: TertiaryPolicyKind, key: string) => {
  const body = { ...POLICY_BODIES[kind] };
  delete body[key];
  return body;
};

describe('policyBodyValid', () => {
  it.each(KINDS)('%s: the approved body is valid', (kind) => {
    expect(policyBodyValid(kind, POLICY_BODIES[kind])).toBe(true);
  });

  it.each(KINDS)('%s: non-object bodies are refused', (kind) => {
    expect(policyBodyValid(kind, null)).toBe(false);
    expect(policyBodyValid(kind, [])).toBe(false);
    expect(policyBodyValid(kind, 'x')).toBe(false);
  });

  it.each(
    KINDS.flatMap((kind) =>
      Object.keys(POLICY_BODIES[kind])
        .filter((key) => !(kind === 'programme' && key === 'prerequisites'))
        .map((key) => [kind, key] as const),
    ),
  )('%s: missing %s refuses (no default)', (kind, key) => {
    expect(policyBodyValid(kind, without(kind, key))).toBe(false);
  });

  it('programme prerequisites are optional but, when present, a non-empty string list', () => {
    expect(policyBodyValid('programme', without('programme', 'prerequisites'))).toBe(true);
    expect(policyBodyValid('programme', { ...POLICY_BODIES.programme, prerequisites: [] })).toBe(false);
    expect(policyBodyValid('programme', { ...POLICY_BODIES.programme, prerequisites: [' '] })).toBe(false);
  });

  it('strings must be non-blank and bounded; integers positive', () => {
    expect(policyBodyValid('fee', { authority: ' ', version_label: 'v' })).toBe(false);
    expect(policyBodyValid('fee', { authority: 'a'.repeat(201), version_label: 'v' })).toBe(false);
    expect(policyBodyValid('waitlist', { ...POLICY_BODIES.waitlist, offer_expiry_minutes: 0 })).toBe(false);
    expect(policyBodyValid('waitlist', { ...POLICY_BODIES.waitlist, offer_expiry_minutes: 1.5 })).toBe(false);
    expect(policyBodyValid('waitlist', { ...POLICY_BODIES.waitlist, on_expiry: 'drop' })).toBe(false);
  });

  it('deferral consequences must each be named', () => {
    const body = POLICY_BODIES.deferral as { consequences: Record<string, string> };
    for (const key of ['academic', 'fee', 'access', 'return']) {
      const consequences = { ...body.consequences, [key]: '' };
      expect(policyBodyValid('deferral', { ...body, consequences })).toBe(false);
    }
    expect(policyBodyValid('deferral', { ...body, consequences: ['x'] })).toBe(false);
  });

  it('standing outcomes must use known kinds with non-empty codes', () => {
    const b = POLICY_BODIES.standing;
    expect(policyBodyValid('standing', { ...b, outcomes: {} })).toBe(false);
    expect(policyBodyValid('standing', { ...b, outcomes: { EXPELLED: ['X'] } })).toBe(false);
    expect(policyBodyValid('standing', { ...b, outcomes: { STANDING: [] } })).toBe(false);
    expect(policyBodyValid('standing', { ...b, outcomes: 'x' })).toBe(false);
  });

  it('award boundaries must be well-formed and strictly ascending', () => {
    const b = POLICY_BODIES.award;
    expect(policyBodyValid('award', { ...b, boundaries: [] })).toBe(false);
    expect(policyBodyValid('award', { ...b, boundaries: [{ class_code: 'P', min: '50' }, { class_code: 'M', min: '50' }] })).toBe(false);
    expect(policyBodyValid('award', { ...b, boundaries: [{ class_code: 'P', min: 'abc' }] })).toBe(false);
    expect(policyBodyValid('award', { ...b, boundaries: [{ class_code: 'P', min: 50 }] })).toBe(false);
    expect(policyBodyValid('award', { ...b, boundaries: ['x'] })).toBe(false);
    expect(policyBodyValid('award', { ...b, decimals: 5 })).toBe(false);
    expect(policyBodyValid('award', { ...b, decimals: -1 })).toBe(false);
    expect(policyBodyValid('award', { ...b, rounding_mode: 'banker' })).toBe(false);
    expect(policyBodyValid('award', { ...b, repeat_treatment: 'first' })).toBe(false);
  });

  it('admission number format is bounded', () => {
    const b = POLICY_BODIES.admission_number_format;
    expect(policyBodyValid('admission_number_format', { ...b, namespace: 'abc' })).toBe(false);
    expect(policyBodyValid('admission_number_format', { ...b, namespace: 7 })).toBe(false);
    expect(policyBodyValid('admission_number_format', { ...b, include_year: 'yes' })).toBe(false);
    expect(policyBodyValid('admission_number_format', { ...b, sequence_pad: 0 })).toBe(false);
    expect(policyBodyValid('admission_number_format', { ...b, sequence_pad: 10 })).toBe(false);
    expect(policyBodyValid('admission_number_format', { ...b, separator: '_' })).toBe(false);
    expect(policyBodyValid('admission_number_format', { ...b, separator: '-' })).toBe(true);
  });
});
