/** The product list is already scoped by the authenticated leaf school. */
export function storedReferences(rows: import('@/lib/api/learner-membership/progression-policies').PolicyVersion[]) {
  const values = rows.flatMap(row => [row.rule_ref, row.notice_ref, row.appeal_ref, ...row.required_evidence]);
  return Array.from(new Set(values.filter((id): id is string =>
    typeof id === 'string' && !!id.trim() && id === id.trim() && id.length <= 200,
  )), id => ({id, title: id}));
}
