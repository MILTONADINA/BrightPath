/** The review of one school record draft. */
import { DraftReview, reviewRow, whetherSet } from './DraftReview';
import type { ChoiceKind } from './recordApi';
import type { SchoolRecordRow, StaffField } from './staffRecordsModel';

const stored = (value: unknown) =>
  Array.isArray(value)
    ? value.join('\n')
    : value === null || value === undefined
      ? ''
      : String(value);

export function StaffDraftReview({
  fields,
  row,
  nameOf,
}: {
  fields: readonly StaffField[];
  row: SchoolRecordRow;
  nameOf: (kind: ChoiceKind, id: string) => string | undefined;
}) {
  const before = row.in_force?.payload ?? {};
  const listed = fields.map((field) =>
    reviewRow(field.label, stored(row.payload[field.name]), stored(before[field.name]), (value) => {
      if (field.type === 'flag') return value === 'true' ? 'Yes' : 'No';
      return field.kind ? (nameOf(field.kind, value) ?? field.label) : value;
    })
  );
  // Kept from an earlier version; this screen has no list that names them.
  const carried = [
    ['class_id', 'Class'],
    ['academic_year_id', 'Academic year'],
  ].flatMap(([key, label]) => {
    const [next, was] = [stored(row.payload[key]), stored(before[key])];
    return next || was ? [reviewRow(label, next, was, whetherSet)] : [];
  });
  return (
    <DraftReview
      draftedBy={row.drafted_by_name}
      reason={row.reason}
      currentVersion={row.in_force?.version_no}
      rows={[...listed, ...carried]}
      note={row.ends ? 'This draft ends the record.' : undefined}
    />
  );
}
