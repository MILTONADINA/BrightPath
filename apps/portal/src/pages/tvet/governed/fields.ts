import type { Field, FieldValues } from '@/components/governed/FieldsDialog';

export const PROVENANCE_FIELDS: readonly Field[] = [
  { name: 'effective_from', label: 'Effective from', type: 'datetime' },
  { name: 'reason', label: 'Reason', multiline: true },
  { name: 'evidence_ref', label: 'Evidence reference' },
];

export const until: Field = {
  name: 'effective_until',
  label: 'Effective until',
  type: 'datetime',
  optional: true,
};

const instant = (value: string | undefined) =>
  value ? new Date(value).toISOString() : undefined;

export const provenance = (values: FieldValues) => ({
  effective_from: instant(values.effective_from),
  effective_until: instant(values.effective_until),
  reason: values.reason,
  evidence_ref: values.evidence_ref,
});
