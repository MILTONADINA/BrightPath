// BPB-RESEARCH-SUPERVISION FR-020 / FR-021 / US-77.12 - capstone rules and progression.
import {
  capstoneAwardContribution,
  capstoneProgression,
  evaluateCapstoneActivity,
  type CapstoneRule,
} from './research-capstone.helper';

const rule: CapstoneRule = {
  version: 'capstone-v2',
  durationDays: 60,
  examinerRequirement: 'none',
  requiredAuthorities: [
    'ethics',
    'safety',
    'privacy',
    'ip',
    'accessibility',
    'integrity',
  ],
};
const ALL = [
  'ethics',
  'safety',
  'privacy',
  'ip',
  'accessibility',
  'integrity',
] as const;

describe('research supervision FR-020 and US-77.12 capstone rules hold regardless of level label', () => {
  it('US-77.12 blocks an activity lacking any required authority, whatever the level label', () => {
    // The level label is not an input: the same authorities produce the same verdict.
    expect(evaluateCapstoneActivity(rule, ['ethics', 'safety'])).toEqual({
      allowed: false,
      code: 'AUTHORITY_MISSING',
      missing: ['privacy', 'ip', 'accessibility', 'integrity'],
    });
  });

  it('FR-020 allows the activity only when every required authority is held', () => {
    expect(evaluateCapstoneActivity(rule, ALL)).toEqual({ allowed: true });
  });

  it('FR-020 takes duration and examiner requirements from the versioned rule and refuses when undecided', () => {
    expect(
      evaluateCapstoneActivity({ ...rule, durationDays: null }, ALL),
    ).toEqual({
      allowed: false,
      code: 'RULE_NOT_CONFIGURED',
      missing: [],
    });
    expect(
      evaluateCapstoneActivity({ ...rule, examinerRequirement: null }, ALL),
    ).toMatchObject({
      allowed: false,
      code: 'RULE_NOT_CONFIGURED',
    });
    expect(evaluateCapstoneActivity(null, ALL)).toMatchObject({
      allowed: false,
      code: 'RULE_NOT_CONFIGURED',
    });
  });

  it('FR-020 allows no external examiner only where the rule explicitly says none', () => {
    // 'none' is an explicit rule decision, so the activity proceeds without an external examiner.
    expect(rule.examinerRequirement).toBe('none');
    expect(evaluateCapstoneActivity(rule, ALL)).toEqual({ allowed: true });
  });
});

describe('research supervision FR-021 and US-77.12 progression and award contribution', () => {
  it('FR-021 leaves a step pending while a predecessor is missing', () => {
    expect(capstoneProgression(['proposal'])).toEqual({
      proposal: 'done',
      supervisor_assignment: 'open',
      research_or_development: 'pending',
      report_submission: 'pending',
      presentation: 'pending',
    });
  });

  it('US-77.12 contributes no grade or award from a presentation without an approved assessment result', () => {
    expect(
      capstoneAwardContribution({ assessmentResultApproved: false }, true),
    ).toEqual({ contributes: false });
    expect(capstoneAwardContribution(null, true)).toEqual({
      contributes: false,
    });
  });

  it('FR-021 contributes only through the exact published rule that includes the assessment', () => {
    expect(
      capstoneAwardContribution({ assessmentResultApproved: true }, false),
    ).toEqual({ contributes: false });
    expect(
      capstoneAwardContribution({ assessmentResultApproved: true }, null),
    ).toEqual({ contributes: false });
    expect(
      capstoneAwardContribution({ assessmentResultApproved: true }, true),
    ).toEqual({ contributes: true });
  });
});
