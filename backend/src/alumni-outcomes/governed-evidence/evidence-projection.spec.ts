import {
  Row,
  build,
  ctx,
  earlier,
  geography,
  journey,
  member,
  metric,
  now,
  receiptId,
  release,
  until,
} from './evidence-fixtures.spec';

const code = (value: string) => ({ response: { code: value } });
const written = (spy: jest.Mock): Row => spy.mock.calls[0][0].data;

describe('J177 reproducible approved metric population, not editable totals', () => {
  it('counts matching sources, approved denominator and nonresponse separately', async () => {
    const r = metric();
    const h = await build(r);
    await release(h, r);
    expect(written(h.tx.alumni_metric_values.create)).toEqual({
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
      id: receiptId,
      metric_id: r.metricId,
      as_of: earlier,
      cohort_digest: r.cohortDigest,
      numerator: 12,
      denominator: 36,
      nonresponse_count: 12,
      cohort_size: 36,
      completeness: 'COMPLETE',
      suppressed: false,
      source_evidence_ref: r.sourceEvidenceRef,
      nonresponse_evidence_ref: r.nonresponseEvidenceRef,
      provenance: r.policy.versionRef,
    });
    expect(h.tx.alumni_evidence_publications.rows[0]).toMatchObject({
      state: 'AVAILABLE',
      // The metric is the subject key, never a JSON id (feature 14 FR-008).
      subject_key: r.metricId,
      projection: {
        numerator: 12,
        denominator: 36,
        nonresponse_count: 12,
      },
    });
    expect(JSON.stringify(h.tx.audit_logs.rows)).not.toContain('subject-');
  });

  it.each([
    ['one matched person', (i: number) => i === 0],
    ['one person who did not match', (i: number) => i !== 0],
  ])('withholds every number when %s would show', async (_name, matches) => {
    const r = metric();
    r.members = r.members.map((m, i) => ({ ...m, matches: matches(i) }));
    const h = await build(r);
    await expect(release(h, r)).resolves.toMatchObject({ state: 'WITHHELD' });
    expect(written(h.tx.alumni_metric_values.create)).toMatchObject({
      numerator: null,
      denominator: null,
      nonresponse_count: null,
      suppressed: true,
      completeness: 'INCOMPLETE',
    });
    expect(h.tx.alumni_evidence_publications.rows[0]).not.toHaveProperty(
      'projection',
    );
  });

  it('applies the higher threshold the policy states', async () => {
    const r = metric();
    r.policy.minCohort = 13;
    const h = await build(r);
    h.definition.min_cohort = 13;
    await expect(release(h, r)).resolves.toMatchObject({ state: 'WITHHELD' });
  });

  it('empty source population is NOT_MEASURED with null numbers, never a measured zero', async () => {
    const r = metric();
    r.members = [];
    const h = await build(r);
    await release(h, r);
    expect(written(h.tx.alumni_metric_values.create)).toMatchObject({
      numerator: null,
      denominator: null,
      cohort_size: 0,
      completeness: 'NOT_MEASURED',
      suppressed: true,
    });
  });

  it.each([
    'missing',
    'killed',
    'withdrawn',
    'incomplete',
    'version',
    'inventory',
    'purpose',
    'threshold',
    'nonresponse',
    'digest',
  ])('denies %s definition or evidence', async (variant) => {
    const r = metric();
    const h = await build(r);
    if (variant === 'missing') h.tx.alumni_metric_definitions.rows.length = 0;
    if (variant === 'killed') h.definition.kill_switch_engaged = true;
    if (variant === 'withdrawn') h.definition.state = 'WITHDRAWN';
    if (variant === 'incomplete') h.definition.population = '';
    if (variant === 'version') r.definitionVersion = 2;
    if (variant === 'inventory') h.definition.event_inventory_ref = 'other';
    if (variant === 'purpose') h.definition.purpose = 'other';
    if (variant === 'threshold') h.definition.min_cohort = 11;
    if (variant === 'nonresponse') r.nonresponseEvidenceRef = '';
    if (variant === 'digest') r.cohortDigest = '';
    await expect(
      h.service.submit(ctx, r.family, receiptId),
    ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.DEFINITION_REQUIRED'));
    expect(h.tx.alumni_evidence_submissions.create).not.toHaveBeenCalled();
  });

  it.each([
    'withdrawn',
    'purpose',
    'audience',
    'field',
    'expired',
    'future',
    'no-evidence',
    'absent',
    'unknown',
  ])('excludes a %s grant from the denominator', async (variant) => {
    const r = metric();
    const m = member(1);
    const grant = { ...m.grants[0] };
    if (variant === 'withdrawn') grant.withdrawn = true;
    if (variant === 'purpose') grant.purpose = 'other';
    if (variant === 'audience') grant.audience = 'other';
    if (variant === 'field') grant.field = 'SALARY';
    if (variant === 'expired') grant.effectiveUntil = now;
    if (variant === 'future') grant.effectiveFrom = until;
    if (variant === 'no-evidence') grant.evidenceRef = '';
    if (variant === 'unknown')
      Object.defineProperty(grant, 'withdrawn', { value: undefined });
    r.members = [
      ...r.members,
      {
        ...m,
        subjectId: 'extra',
        grants: variant === 'absent' ? [] : [grant],
      },
    ];
    const h = await build(r);
    await release(h, r);
    expect(written(h.tx.alumni_metric_values.create)).toMatchObject({
      denominator: 36,
      numerator: 12,
    });
  });

  it.each(['duplicate', 'no-source', 'no-subject', 'untyped-answer'])(
    'refuses ambiguous %s source identity or answer',
    async (variant) => {
      const r = metric();
      const m = member(0);
      r.members =
        variant === 'duplicate'
          ? [m, m]
          : [
              {
                ...m,
                sourceRef: variant === 'no-source' ? '' : m.sourceRef,
                subjectId: variant === 'no-subject' ? '' : m.subjectId,
              },
            ];
      if (variant === 'untyped-answer')
        Object.defineProperty(r.members[0], 'matches', { value: 'unverified' });
      const h = await build(r);
      await expect(
        h.service.submit(ctx, r.family, receiptId),
      ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.SOURCE_INVALID'));
    },
  );

  it.each(['reducer', 'denominatorRule'])(
    'refuses an unsupported policy %s without selecting a default',
    async (field) => {
      const r = metric();
      Object.defineProperty(r, field, { value: 'not-approved' });
      const h = await build(r);
      await expect(
        h.service.submit(ctx, r.family, receiptId),
      ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.DEFINITION_REQUIRED'));
    },
  );
});

describe('J178 reproducible consented coarse geography', () => {
  it.each(['COUNTRY', 'REGION'] as const)(
    'aggregates only exact %s field grants, never person markers',
    async (level) => {
      const r = geography();
      r.level = level;
      const h = await build(r);
      await expect(release(h, r)).resolves.toMatchObject({
        state: 'AVAILABLE',
      });
      expect(h.tx.alumni_geography_projection.createMany).toHaveBeenCalledWith({
        data: [
          {
            tenant_id: ctx.tenantId,
            organization_id: ctx.organizationId,
            level,
            consent_level: level,
            filter_key: '',
            region_code: level === 'COUNTRY' ? 'KE' : 'KE-30',
            count: 36,
            as_of: earlier,
          },
        ],
      });
    },
  );

  it('refuses a level finer than coarse even from an untyped importer', async () => {
    const r = geography();
    Object.defineProperty(r, 'level', { value: 'CITY' });
    const h = await build(r);
    await expect(
      h.service.submit(ctx, r.family, receiptId),
    ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.PRECISION_REFUSED'));
  });

  it('country-only grants never authorize a region projection', async () => {
    const r = geography();
    r.level = 'REGION';
    r.members = r.members.map((m) => ({
      ...m,
      grants: m.grants.filter((g) => g.field !== 'LOCATION_REGION'),
    }));
    const h = await build(r);
    await expect(release(h, r)).resolves.toMatchObject({ state: 'WITHHELD' });
    expect(h.tx.alumni_geography_projection.createMany).not.toHaveBeenCalled();
  });

  it('withholds the whole snapshot when any cell is too small to hide', async () => {
    const r = geography();
    r.members = r.members.map((m, i) => ({ ...m, country: i ? 'KE' : 'UG' }));
    const h = await build(r);
    await expect(release(h, r)).resolves.toMatchObject({ state: 'WITHHELD' });
    expect(h.tx.alumni_geography_projection.createMany).not.toHaveBeenCalled();
    expect(
      JSON.stringify(h.tx.alumni_evidence_publications.rows),
    ).not.toContain('UG');
  });

  it('withholds cells below the higher threshold the policy states', async () => {
    const r = geography();
    r.policy.minCohort = 37;
    const h = await build(r);
    await expect(release(h, r)).resolves.toMatchObject({ state: 'WITHHELD' });
  });

  it('orders independently disclosable cells deterministically', async () => {
    const r = geography();
    r.members = r.members.map((m, i) => ({
      ...m,
      country: i < 18 ? 'UG' : 'KE',
    }));
    const h = await build(r);
    await release(h, r);
    const rows =
      h.tx.alumni_geography_projection.createMany.mock.calls[0][0].data;
    expect(rows.map((row) => row.region_code)).toEqual(['KE', 'UG']);
  });

  it.each([null, '', 'x'.repeat(21)])(
    'refuses invalid coarse source code %j',
    async (country) => {
      const r = geography();
      r.members = [{ ...member(1), country }];
      const h = await build(r);
      await expect(
        h.service.submit(ctx, r.family, receiptId),
      ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.SOURCE_INVALID'));
    },
  );

  it('refuses a filter identifier wider than the storage contract', async () => {
    const r = geography();
    r.filterKey = 'x'.repeat(101);
    const h = await build(r);
    await expect(
      h.service.submit(ctx, r.family, receiptId),
    ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.PRECISION_REFUSED'));
  });

  it('refuses truncation of a snapshot over the existing reader bound', async () => {
    const r = geography();
    r.members = Array.from({ length: 501 }, (_, i) => ({
      ...member(i),
      country: `region-${i}`,
    }));
    const h = await build(r);
    await expect(
      h.service.submit(ctx, r.family, receiptId),
    ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.SOURCE_INVALID'));
  });
});

describe('J179 controlled receipt importer, not a ready checkbox', () => {
  it('publishes independently verified profile evidence', async () => {
    const r = journey();
    const h = await build(r);
    await release(h, r);
    expect(written(h.tx.alumni_journey_evidence.create)).toEqual({
      ...r.evidence,
      id: receiptId,
      tenant_id: ctx.tenantId,
      organization_id: ctx.organizationId,
    });
  });

  it.each([
    'journey',
    'surface',
    'admitted_in_profile',
    'consent_evidence_ref',
    'privacy_evidence_ref',
    'recovery_evidence_ref',
  ] as const)('refuses missing actual %s evidence', async (field) => {
    const r = journey();
    r.evidence[field] = '';
    const h = await build(r);
    await expect(
      h.service.submit(ctx, r.family, receiptId),
    ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.JOURNEY_REQUIRED'));
    expect(h.tx.alumni_evidence_submissions.create).not.toHaveBeenCalled();
  });

  it('a signature reference alone collapses cache mode to connected-only', async () => {
    const r = journey();
    r.evidence.mode = 'SIGNED_CACHE';
    r.evidence.cache_signature_ref = 'cache-receipt-1';
    r.evidence.cache_max_age_seconds = 60;
    const h = await build(r);
    await release(h, r);
    expect(written(h.tx.alumni_journey_evidence.create)).toMatchObject({
      mode: 'CONNECTED_ONLY',
      cache_signature_ref: null,
      cache_max_age_seconds: null,
    });
  });

  it.each(['valid', 'expired', 'overlong', 'no-signature'])(
    'independently verified cache: %s',
    async (variant) => {
      const r = journey();
      r.evidence.mode = 'SIGNED_CACHE';
      r.evidence.cache_signature_ref =
        variant === 'no-signature' ? null : 'cache-receipt-1';
      r.evidence.cache_max_age_seconds = variant === 'overlong' ? 86401 : 60;
      r.cacheVerifiedUntil = variant === 'expired' ? now : until;
      const h = await build(r);
      await release(h, r);
      expect(written(h.tx.alumni_journey_evidence.create).mode).toBe(
        variant === 'valid' ? 'SIGNED_CACHE' : 'CONNECTED_ONLY',
      );
    },
  );
});
