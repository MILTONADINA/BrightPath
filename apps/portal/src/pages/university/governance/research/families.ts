import type { Field, FieldValues } from '@/components/governed/FieldsDialog';
import { lines } from '@/components/governed/inputs';

const flag = (name: string, label: string): Field => ({ name, label, type: 'check' });
const list = (name: string, label: string, optional = false): Field => ({
  name,
  label,
  multiline: true,
  helper: 'One per line',
  optional,
});
const is = (v: FieldValues, name: string) => v[name] === 'true';
const CHOICE = (values: string[]) =>
  values.map((value) => ({ value, label: value.replace(/_/g, ' ') }));

export const FAMILIES: Record<
  string,
  { label: string; fields: readonly Field[]; values: (v: FieldValues) => object }
> = {
  decision_vocabularies: {
    label: 'Decision words',
    fields: [list('labels', 'Decision labels')],
    values: (v) => ({ labels: lines(v.labels) }),
  },
  examiner_rules: {
    label: 'Examiner rules',
    fields: [
      flag('external_examiner_required', 'External examiner required'),
      flag('viva_required', 'Viva required'),
    ],
    values: (v) => ({
      external_examiner_required: is(v, 'external_examiner_required'),
      viva_required: is(v, 'viva_required'),
    }),
  },
  supervision_rules: {
    label: 'Supervision rules',
    fields: [
      list('qualifications', 'Supervisor qualifications'),
      { name: 'capacity', label: 'Supervision capacity', type: 'number' },
      flag('co_supervisor_allowed', 'Co-supervisor allowed'),
      flag('requires_proposal_review', 'Proposal review required'),
      { name: 'composition', label: 'Composition rule', multiline: true },
      { name: 'conflict', label: 'Conflict rule', multiline: true },
      { name: 'continuity', label: 'Continuity rule', multiline: true },
      { name: 'appeal', label: 'Appeal rule', multiline: true },
    ],
    values: (v) => ({
      qualifications: lines(v.qualifications),
      capacity: Number(v.capacity),
      co_supervisor_allowed: is(v, 'co_supervisor_allowed'),
      requires_proposal_review: is(v, 'requires_proposal_review'),
      composition: v.composition,
      conflict: v.conflict,
      continuity: v.continuity,
      appeal: v.appeal,
    }),
  },
  capstone_rules: {
    label: 'Capstone rules',
    fields: [
      {
        name: 'classification',
        label: 'Classification',
        type: 'select',
        options: CHOICE(['capstone', 'non_capstone']),
      },
      {
        name: 'rationale',
        label: 'Rationale (non-capstone only)',
        multiline: true,
        optional: true,
      },
      {
        name: 'duration_days',
        label: 'Duration in days (capstone only)',
        type: 'number',
        optional: true,
      },
      {
        name: 'examiner_requirement',
        label: 'Examiner (capstone only)',
        type: 'select',
        optional: true,
        options: CHOICE(['external', 'internal', 'none']),
      },
      {
        ...list('required_authorities', 'Required authorities (capstone only)', true),
        helper: 'One per line: ethics, safety, privacy, ip, accessibility, integrity',
      },
      flag('award_includes_assessment', 'Award includes this assessment'),
    ],
    values: (v) =>
      v.classification === 'non_capstone'
        ? { classification: 'non_capstone', rationale: v.rationale }
        : {
            classification: 'capstone',
            duration_days: Number(v.duration_days),
            examiner_requirement: v.examiner_requirement,
            required_authorities: lines(v.required_authorities),
            award_includes_assessment: is(v, 'award_includes_assessment'),
          },
  },
};
