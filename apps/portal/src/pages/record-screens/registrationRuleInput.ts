export function draftFields(form: FormData, late: boolean) {
  const value = (k: string) => String(form.get(k) ?? '').trim();
  const effectiveFrom = value('date');
  if (!effectiveFrom) return;
  if (late) {
    const transitionKinds = form.getAll('changes');
    if (!transitionKinds.length || !value('Notice') || !value('Refund')) return;
    return {
      effectiveFrom,
      transitionKinds,
      notation: value('notation') || undefined,
      noticeRequired: value('Notice') === 'yes',
      refundRequired: value('Refund') === 'yes',
    };
  }
  const values = form.getAll('limit');
  const limits = form
    .getAll('kind')
    .map((kind, i) => ({ kind: String(kind).trim(), limit: Number(values[i]) }));
  if (limits.some((x, i) => !x.kind || !values[i] || !Number.isInteger(x.limit) || x.limit < 0))
    return;
  return { effectiveFrom, limits, authority: value('authority') || undefined };
}
