import type { Field, FieldValues } from '@/components/governed/FieldsDialog';
import { lines, toIso } from '@/components/governed/inputs';
import type { Choice, Fact, FamilyId, RuleChoice } from './api';

const choices = (values: readonly Choice[]) => values.map((c) => ({ value: c.id, label: c.label }));

/** A waiver names one prerequisite of one course; the pair is a single choice. */
const pairOf = (rule: RuleChoice, code: string) => JSON.stringify([rule.id, code]);

const waiverPairs = (codes: readonly string[], rules: readonly RuleChoice[]) =>
  rules.flatMap((rule) =>
    rule.prerequisites
      .filter((code) => codes.includes(code))
      .map((code) => ({ value: pairOf(rule, code), label: `${code} for ${rule.label}` }))
  );

const WHY: readonly Field[] = [
  { name: 'reason', label: 'Reason', multiline: true },
  { name: 'evidence', label: 'Evidence references', multiline: true, helper: 'One per line' },
];

export function factFields(
  family: FamilyId,
  codes: readonly string[],
  evidence: readonly Choice[],
  rules: readonly RuleChoice[]
): Field[] {
  const waiver = family === 'prerequisite_waiver';
  const extra: Field[] = [];
  if (family === 'achievement') {
    extra.push(
      {
        name: 'source_id',
        label: 'Published achievement',
        type: 'select',
        options: choices(evidence),
      },
      { name: 'passed', label: 'Passed', type: 'check' }
    );
  }
  if (waiver) {
    extra.push({
      name: 'evidence_id',
      label: 'Accepted achievement',
      type: 'select',
      options: choices(evidence),
    });
  }
  return [
    waiver
      ? {
          name: 'pair',
          label: 'Prerequisite and course',
          type: 'select',
          options: waiverPairs(codes, rules),
        }
      : {
          name: 'criterion',
          label: 'Code',
          type: 'select',
          options: codes.map((value) => ({ value, label: value.replace(/_/g, ' ') })),
        },
    {
      name: 'state',
      label: 'Decision',
      type: 'select',
      options: ['accepted', 'rejected'].map((value) => ({ value, label: value })),
    },
    { name: 'effective_to', label: 'Valid until', type: 'datetime' },
    ...extra,
    ...WHY,
  ];
}

export const withdrawalFields = (): Field[] => [...WHY];

/** `history` is newest first, so the first match is the record being replaced. */
export function factBody(
  family: FamilyId,
  v: FieldValues,
  history: readonly Fact[],
  rules: readonly RuleChoice[]
): Record<string, unknown> {
  const [ruleId, code] =
    family === 'prerequisite_waiver'
      ? (JSON.parse(v.pair) as [string, string])
      : [undefined, v.criterion];
  const course = rules.find((rule) => rule.id === ruleId)?.course_key ?? '';
  return {
    criterion: code,
    state: v.state,
    effective_to: toIso(v.effective_to),
    reason: v.reason,
    evidence: lines(v.evidence),
    supersedes_id:
      history.find((f) => f.criterion === code && f.rule_course_key === course)?.id ?? null,
    ...(family === 'achievement'
      ? {
          source_kind: 'published_result',
          source_id: v.source_id,
          grade_state: 'published',
          passed: v.passed === 'true',
        }
      : {}),
    ...(ruleId ? { rule_id: ruleId, evidence_id: v.evidence_id } : {}),
  };
}

/** Ends one accepted record. It keeps that record's dates and needs no new evidence. */
export const withdrawalBody = (fact: Fact, v: FieldValues): Record<string, unknown> => ({
  criterion: fact.criterion,
  state: 'revoked',
  effective_to: fact.effective_to,
  reason: v.reason,
  evidence: lines(v.evidence),
  supersedes_id: fact.id,
});

/** Only the newest version of a record can be withdrawn, while it is in force. */
export const withdrawable = (fact: Fact, history: readonly Fact[], now = new Date()): boolean =>
  fact.state === 'accepted' &&
  new Date(fact.effective_to) > now &&
  !history.some(
    (f) =>
      f.criterion === fact.criterion &&
      f.rule_course_key === fact.rule_course_key &&
      f.version > fact.version
  );
