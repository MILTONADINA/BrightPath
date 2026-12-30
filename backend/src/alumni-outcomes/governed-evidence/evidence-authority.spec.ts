import { assertReceipt, current, nonblank } from './evidence-guard';
import {
  NoEvidenceReleaseAdmission,
  NoNamedEvidenceApprover,
  UnavailableEvidenceReceipts,
} from './evidence-contract';
import {
  build,
  buildUnbound,
  ctx,
  families,
  factories,
  metric,
  now,
  receiptId,
  release,
  reviewer,
  until,
} from './evidence-fixtures.spec';

const code = (value: string) => ({ response: { code: value } });

describe('governed evidence authority', () => {
  it('release refuses before any receipt, source or database access', async () => {
    const h = await build();
    h.admission.isAdmitted.mockResolvedValue(false);
    await expect(
      h.service.submit(ctx, 'METRIC_VALUES', receiptId),
    ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.RELEASE_DISABLED'));
    expect(h.reader.loadVerified).not.toHaveBeenCalled();
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
  });

  it('all default ports refuse, with no automatic operator approval', async () => {
    await expect(new NoNamedEvidenceApprover().isNamedApprover()).resolves.toBe(
      false,
    );
    await expect(new NoEvidenceReleaseAdmission().isAdmitted()).resolves.toBe(
      false,
    );
    await expect(
      new UnavailableEvidenceReceipts().loadVerified(),
    ).resolves.toBeNull();
    const h = await build();
    const unbound = await buildUnbound(h.prisma);
    await expect(
      unbound.submit(ctx, 'METRIC_VALUES', receiptId),
    ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.RELEASE_DISABLED'));
  });

  it.each(families)('unknown authority refuses %s', async (family) => {
    const h = await build(null);
    await expect(
      h.service.submit(ctx, family, receiptId),
    ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.UNAVAILABLE'));
    expect(h.tx.audit_logs.create).not.toHaveBeenCalled();
  });

  it.each(['tenantId', 'organizationId', 'id', 'family'] as const)(
    'refuses swapped %s without presence leakage',
    async (field) => {
      const r = metric();
      const h = await build({ ...r, [field]: 'different' });
      await expect(
        h.service.submit(ctx, r.family, receiptId),
      ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.UNAVAILABLE'));
      expect(h.tx.alumni_evidence_submissions.create).not.toHaveBeenCalled();
    },
  );

  it.each([
    'versionRef',
    'sourceInventoryRef',
    'purpose',
    'audience',
    'legalBasisRef',
    'retentionRef',
    'correctionRef',
    'methodologyRef',
    'publishedBy',
    'authoredBy',
  ] as const)('requires approved policy %s', async (field) => {
    const r = metric();
    r.policy[field] = '  ';
    const h = await build(r);
    await expect(
      h.service.submit(ctx, r.family, receiptId),
    ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.POLICY_REQUIRED'));
  });

  it('refuses a policy its own author published', async () => {
    const r = metric();
    r.policy.publishedBy = r.policy.authoredBy;
    const h = await build(r);
    await expect(
      h.service.submit(ctx, r.family, receiptId),
    ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.POLICY_REQUIRED'));
  });

  it.each([0, 9, 10.5, NaN])(
    'rejects invalid policy threshold %s',
    async (minCohort) => {
      const r = metric();
      r.policy.minCohort = minCohort;
      const h = await build(r);
      await expect(
        h.service.submit(ctx, r.family, receiptId),
      ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.POLICY_REQUIRED'));
    },
  );

  it.each([
    'expired',
    'future',
    'snapshot-before-policy',
    'expired-receipt',
    'invalid-date',
    'missing-source',
    'missing-reason',
  ])('refuses %s evidence', async (variant) => {
    const r = metric();
    if (variant === 'expired') r.policy.effectiveUntil = now;
    if (variant === 'future') r.policy.effectiveFrom = until;
    if (variant === 'snapshot-before-policy')
      r.snapshotAt = new Date('2026-01-01T00:00:00Z');
    if (variant === 'expired-receipt') r.expiresAt = now;
    if (variant === 'invalid-date') r.snapshotAt = new Date(NaN);
    if (variant === 'missing-source') r.sourceEvidenceRef = '';
    if (variant === 'missing-reason') r.reason = '';
    const h = await build(r);
    await expect(
      h.service.submit(ctx, r.family, receiptId),
    ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.POLICY_REQUIRED'));
  });

  it.each(families)(
    'a faithful %s retry writes no second row or audit',
    async (family) => {
      const h = await build();
      await release(h, factories[family]());
      const audits = h.tx.audit_logs.rows.length;
      await expect(
        h.service.submit(ctx, family, receiptId),
      ).resolves.toMatchObject({ replayed: true });
      await expect(
        h.service.publish(reviewer, family, receiptId),
      ).resolves.toMatchObject({ replayed: true, version: 1 });
      expect(h.tx.alumni_evidence_submissions.rows).toHaveLength(1);
      expect(h.tx.alumni_evidence_publications.rows).toHaveLength(1);
      expect(h.tx.audit_logs.rows).toHaveLength(audits);
      expect(
        h.tx.alumni_metric_values.rows.length +
          h.tx.alumni_journey_evidence.rows.length +
          h.tx.alumni_geography_projection.createMany.mock.calls.length,
      ).toBe(1);
    },
  );

  it.each(['P2034', 'P2002'])(
    'returns reconcile-same-identity on %s',
    async (dbCode) => {
      const h = await build();
      h.prisma.$transaction.mockRejectedValue({ code: dbCode });
      await expect(
        h.service.submit(ctx, 'METRIC_VALUES', receiptId),
      ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.RETRY_SAME_RECEIPT'));
    },
  );

  it.each([new Error('audit unavailable'), null, { code: 'OTHER' }])(
    'never fabricates success for an indeterminate transaction %j',
    async (error) => {
      const h = await build();
      h.prisma.$transaction.mockRejectedValue(error);
      await expect(
        h.service.submit(ctx, 'METRIC_VALUES', receiptId),
      ).rejects.toBe(error);
    },
  );

  it('runs every write step serializably', async () => {
    const h = await build();
    await release(h, metric());
    for (const call of h.prisma.$transaction.mock.calls)
      expect(call[1]).toEqual({ isolationLevel: 'Serializable' });
  });

  it('uses inclusive-start, exclusive-end windows and rejects malformed input', () => {
    expect(current(now, until, now)).toBe(true);
    expect(current(now, until, until)).toBe(false);
    expect(nonblank(null)).toBe(false);
    expect(() =>
      assertReceipt(null, ctx, 'METRIC_VALUES', receiptId, now),
    ).toThrow();
  });

  it('allows the clock binding to be omitted while real authority remains required', async () => {
    const h = await build(null);
    const service = await buildUnbound(h.prisma, h);
    await expect(
      service.submit(ctx, 'METRIC_VALUES', receiptId),
    ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.UNAVAILABLE'));
  });
});
