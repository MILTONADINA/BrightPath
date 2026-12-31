import type { Field, FieldValues } from '@/components/governed/FieldsDialog';
import { lines, toIso } from '@/components/governed/inputs';
import type { Choice, Fact, FamilyId } from './api';

const options = (values: readonly string[]) =>
  values.map((value) => ({ value, label: value.replace(/_/g, ' ') }));

export function factFields(
  family: FamilyId,
  codes: readonly string[],
  evidence: readonly Choice[]
): Field[] {
  const extra: Field[] = [];
  if (family === 'achievement') {
    extra.push(
      {
        name: 'source_kind',
        label: 'Source',
        type: 'select',
        options: options(['published_result', 'transfer', 'equivalency']),
      },
      { name: 'source_id', label: 'Reference on the source document' },
      { name: 'source_version', label: 'Source version', type: 'number' },
      {
        name: 'grade_state',
        label: 'Grade state',
        type: 'select',
        options: options(['published', 'unpublished']),
      },
      { name: 'passed', label: 'Passed', type: 'check' },
      { name: 'transfer_corrected', label: 'Transfer was corrected', type: 'check' }
    );
  }
  if (family === 'prerequisite_waiver') {
    extra.push(
      { name: 'rule_version', label: 'Prerequisite rule version', type: 'number' },
      {
        name: 'evidence_id',
        label: 'Accepted achievement',
        type: 'select',
        options: evidence.map((c) => ({ value: c.id, label: c.label })),
      }
    );
  }
  return [
    { name: 'criterion', label: 'Code', type: 'select', options: options(codes) },
    {
      name: 'state',
      label: 'Decision',
      type: 'select',
      options: options(['accepted', 'rejected', 'revoked']),
    },
    { name: 'effective_to', label: 'Valid until', type: 'datetime' },
    ...extra,
    { name: 'reason', label: 'Reason', multiline: true },
    { name: 'evidence', label: 'Evidence references', multiline: true, helper: 'One per line' },
  ];
}

/** `history` is newest first, so the first match is the record being replaced. */
export function factBody(
  family: FamilyId,
  v: FieldValues,
  history: readonly Fact[]
): Record<string, unknown> {
  const body: Record<string, unknown> = {
    criterion: v.criterion,
    state: v.state,
    effective_to: toIso(v.effective_to),
    reason: v.reason,
    evidence: lines(v.evidence),
    supersedes_id: history.find((f) => f.criterion === v.criterion)?.id ?? null,
  };
  if (family === 'achievement') {
    Object.assign(body, {
      source_kind: v.source_kind,
      source_id: v.source_id,
      source_version: Number(v.source_version),
      grade_state: v.grade_state,
      passed: v.passed === 'true',
      transfer_corrected: v.transfer_corrected === 'true',
    });
  }
  if (family === 'prerequisite_waiver') {
    Object.assign(body, { rule_version: Number(v.rule_version), evidence_id: v.evidence_id });
  }
  return body;
}

/** The latest record of each code, kept only when it is accepted. */
export function acceptedEvidence(history: readonly Fact[]): Choice[] {
  const latest = new Map<string, Fact>();
  for (const fact of history) if (!latest.has(fact.criterion)) latest.set(fact.criterion, fact);
  return [...latest.values()]
    .filter((f) => f.state === 'accepted')
    .map((f) => ({ id: f.id, label: `${f.criterion} (version ${f.version})` }));
}
