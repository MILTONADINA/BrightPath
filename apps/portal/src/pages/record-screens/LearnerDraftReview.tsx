/** The review of one learner record draft. */
import { DraftReview, reviewRow, whetherSet } from './DraftReview';
import { useChoiceLabels } from './useChoiceLabels';
import {
  FAMILIES,
  formValuesOf,
  type LearnerFamily,
  type LearnerRecordRow,
} from './learnerRecordsModel';

export function LearnerDraftReview({
  family,
  row,
}: {
  family: LearnerFamily;
  row: LearnerRecordRow;
}) {
  const draft = formValuesOf(family, row);
  const current = formValuesOf(family, { ...row, content: row.in_force?.content });
  const teamName = useChoiceLabels('team', [draft.team_id ?? '', current.team_id ?? '']);
  const fields = FAMILIES[family].fields.map((field) =>
    reviewRow(field.label, draft[field.name], current[field.name], (value) =>
      field.type === 'team' ? (teamName(value) ?? 'Team') : value
    )
  );
  // Carried over from an earlier version; no field or list here names them.
  const carried = [
    ['academic_year_id', 'Academic year'],
    ['term_id', 'Term'],
  ].flatMap(([key, label]) => {
    const [next, was] = [row.content?.[key], row.in_force?.content?.[key]].map((value) =>
      String(value ?? '')
    );
    return next || was ? [reviewRow(label, next, was, whetherSet)] : [];
  });
  return (
    <DraftReview
      draftedBy={row.drafted_by_name}
      reason={row.reason}
      currentVersion={row.in_force?.version}
      rows={[...fields, ...carried]}
      note={
        row.action === 'REVOKE'
          ? 'This draft revokes the record: nothing below stays in force.'
          : undefined
      }
    />
  );
}
