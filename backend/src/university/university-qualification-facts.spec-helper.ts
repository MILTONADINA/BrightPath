/**
 * Turns the plain "what the school knows" rows of the registration and
 * publication specs into the governed qualification records their readers use.
 */
type Row = Record<string, unknown>;

const PAST = new Date('2020-01-01T00:00:00Z');
const FUTURE = new Date('2099-01-01T00:00:00Z');
let serial = 0;

const fact = (family: string, row: Row, extra: Row): Row => ({
  id: `qf-${(serial += 1)}`,
  tenant_id: row.tenant_id,
  organization_id: row.organization_id,
  family,
  programme_id: 'ap-any',
  rule_course_key: '',
  state: 'accepted',
  effective_from: PAST,
  effective_to: FUTURE,
  ...extra,
});

export const achievementFact = (row: Row): Row => {
  const version = Number(row.achievement_version ?? 1);
  const unsettled =
    row.grade_state === 'unpublished' || row.transfer_corrected === true;
  return fact('achievement', row, {
    subject_id: row.student_id,
    criterion: row.course_key,
    version,
    state: unsettled ? 'rejected' : 'accepted',
    grade_state: row.grade_state,
    passed: row.passed,
    source_kind: row.transfer_equivalency_id
      ? 'equivalency'
      : 'published_result',
    source_id: row.transfer_equivalency_id ?? 'result',
    transfer_corrected: row.transfer_corrected ?? false,
    created_at: new Date(PAST.getTime() + version),
  });
};

export const waiverFact = (row: Row): Row =>
  fact('prerequisite_waiver', row, {
    subject_id: row.student_id,
    criterion: row.course_key,
    rule_version: row.rule_version,
    rule_course_key: row.rule_course_key,
    ...(row.programme_id ? { programme_id: row.programme_id } : {}),
    evidence_id: row.evidence_id,
    version: row.rule_version,
    state: row.approved === false ? 'rejected' : 'accepted',
  });

export const lecturerFact = (row: Row): Row =>
  fact('lecturer_qualification', row, {
    programme_id: `ap-${String(row.programme_key)}`,
    subject_id: row.staff_id,
    criterion: 'qualified',
    version: 1,
    effective_from: row.effective_from,
    effective_to: row.effective_to ?? FUTURE,
  });

export const providerFact = (row: Row): Row =>
  fact('delivery_provider', row, {
    subject_id: 'provider-principal',
    criterion: row.provider_code,
    version: 1,
    state: row.revoked_at ? 'revoked' : 'accepted',
    effective_from: row.admitted_from,
  });
