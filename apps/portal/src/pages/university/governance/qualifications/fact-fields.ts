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
        name: 'source_id',
        label: 'Published achievement',
        type: 'select',
        options: evidence.map((c) => ({ value: c.id, label: c.label })),
      },
      { name: 'passed', label: 'Passed', type: 'check' }
    );
  }
  if (family === 'prerequisite_waiver') {
    extra.push(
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
      source_kind: 'published_result',
      source_id: v.source_id,
      grade_state: 'published',
      passed: v.passed === 'true',
    });
  }
  if (family === 'prerequisite_waiver') {
    Object.assign(body, { evidence_id: v.evidence_id });
  }
  return body;
}
