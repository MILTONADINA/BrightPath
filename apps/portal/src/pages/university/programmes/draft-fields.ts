import type { Field, FieldValues } from '@/components/governed/FieldsDialog';
import { toIso } from '@/components/governed/inputs';

export const CONTENT_FIELDS: readonly Field[] = [
  { name: 'name', label: 'Name' },
  { name: 'program_type', label: 'Programme type' },
  { name: 'duration_years', label: 'Duration in years' },
  { name: 'total_credits', label: 'Total credits', type: 'number' },
  { name: 'description', label: 'Description', multiline: true, optional: true },
  { name: 'requirements', label: 'Entry requirements', multiline: true, optional: true },
  { name: 'is_offered', label: 'The school offers this programme', type: 'check' },
  { name: 'effective_from', label: 'Takes effect from', type: 'datetime' },
  { name: 'reason', label: 'Reason', multiline: true },
];

export const draftContent = (v: FieldValues) => ({
  name: v.name,
  program_type: v.program_type,
  duration_years: v.duration_years,
  total_credits: Number(v.total_credits),
  ...(v.description ? { description: v.description } : {}),
  ...(v.requirements ? { requirements: v.requirements } : {}),
  is_offered: v.is_offered === 'true',
  effective_from: toIso(v.effective_from),
  reason: v.reason,
});
