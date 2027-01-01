/** J162 (feature 91 FR-017, FR-021): void one recorded outcome. */
import { INVALIDATION_OPERATIONS } from './api';
import { PROVENANCE_FIELDS, provenance } from './fields';
import { RequestSection, type RequestKind } from './RequestSection';

const KINDS: readonly RequestKind[] = [
  {
    label: 'Draft an invalidation',
    fields: [
      {
        name: 'outcome_id',
        label: 'Outcome id',
        helper: 'Only the assessor who recorded the outcome may draft this.',
      },
      { name: 'expected_rule_version_id', label: 'Rule version id of that outcome' },
      ...PROVENANCE_FIELDS,
    ],
    body: (values) => ({
      outcome_id: values.outcome_id.trim(),
      expected_rule_version_id: values.expected_rule_version_id.trim(),
      ...provenance(values),
    }),
  },
];

export function InvalidationTab({ schoolId, personId }: { schoolId: string; personId: string }) {
  return (
    <RequestSection
      operations={INVALIDATION_OPERATIONS}
      schoolId={schoolId}
      personId={personId}
      kinds={KINDS}
    />
  );
}
