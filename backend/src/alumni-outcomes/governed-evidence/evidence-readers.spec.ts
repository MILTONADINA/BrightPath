import { ErrorCode } from '../../common/errors/error-codes';
import { AlumniGeographyService } from '../alumni-geography.service';
import { AlumniJourneysService } from '../alumni-journeys.service';
import { AlumniMetricsService } from '../alumni-metrics.service';
import type { AlumniOutcomesContext } from '../alumni-outcomes-scope.helper';
import type { PrismaService } from '../../prisma/prisma.service';
import { asDouble } from '../../common/testing/prisma-double.spec-helper';
import {
  Harness,
  Row,
  build,
  correctionId,
  ctx,
  geography,
  journey,
  member,
  metric,
  metricId,
  now,
  receiptId,
  release,
} from './evidence-fixtures.spec';

const code = (value: string) => ({ response: { code: value } });
const otherScopes: [string, AlumniOutcomesContext][] = [
  ['tenant', { ...ctx, tenantId: '10000000-0000-4000-8000-000000000001' }],
  [
    'school',
    { ...ctx, organizationId: '10000000-0000-4000-8000-000000000002' },
  ],
];
const correction = {
  id: correctionId,
  snapshotAt: now,
  supersedesRef: receiptId,
  reason: 'source-correction',
};

function readers(h: Harness) {
  const prisma = asDouble<PrismaService>(h.prisma);
  const metrics = new AlumniMetricsService(prisma, h.service);
  const geo = new AlumniGeographyService(prisma, h.service);
  const journeys = new AlumniJourneysService(prisma, h.service);
  return {
    metric: (scope: AlumniOutcomesContext = ctx) =>
      metrics.read(scope, metricId),
    geography: (scope: AlumniOutcomesContext = ctx) =>
      geo.project(scope, {
        organization_id: scope.organizationId,
        level: 'COUNTRY',
      }),
    journeys: (scope: AlumniOutcomesContext = ctx, page: Row = {}) =>
      journeys.list(scope, {
        organization_id: scope.organizationId,
        ...page,
      }),
  };
}

/** One published version of each family, so every reader has a control. */
async function published() {
  const h = await build();
  await release(h, metric());
  await release(h, { ...geography(), id: receiptId + '-geo' });
  await release(h, { ...journey(), id: receiptId + '-journey' });
  return h;
}

const expire = (h: Harness) => {
  for (const row of h.tx.alumni_evidence_publications.rows) {
    row.expires_at = now;
  }
};

describe('AC1 the readers return only the version in force', () => {
  it('metric: a withheld correction hides the older and any newer row', async () => {
    const h = await build();
    await release(h, metric());
    const read = readers(h).metric;
    await expect(read()).resolves.toMatchObject({
      completeness: 'COMPLETE',
      numerator: '12',
      denominator: '36',
    });
    await release(h, {
      ...metric(),
      ...correction,
      members: Array.from({ length: 36 }, (_, i) => ({
        ...member(i),
        matches: i > 0,
      })),
    });
    // A newer row nobody published: a reader taking the newest would show it.
    h.tx.alumni_metric_values.rows.push({
      ...h.tx.alumni_metric_values.rows[0],
      id: 'unpublished',
      as_of: new Date('2026-12-22T12:30:00Z'),
    });
    await expect(read()).resolves.toMatchObject({
      as_of: now,
      completeness: 'NOT_MEASURED',
      suppressed: true,
      numerator: null,
      denominator: null,
      nonresponse_count: null,
    });
  });

  it('metric: an expired version reads NOT_MEASURED, never the stored row', async () => {
    const h = await published();
    expire(h);
    await expect(readers(h).metric()).resolves.toMatchObject({
      as_of: null,
      completeness: 'NOT_MEASURED',
      numerator: null,
    });
  });

  it('geography: a withheld correction hides the older cells', async () => {
    const h = await build();
    await release(h, geography());
    const read = readers(h).geography;
    await expect(read()).resolves.toMatchObject({
      total: 36,
      regions: [{ key: 'KE', count: 36 }],
    });
    await release(h, {
      ...geography(),
      ...correction,
      members: Array.from({ length: 36 }, (_, i) => ({
        ...member(i),
        country: i ? 'KE' : 'UG',
      })),
    });
    await expect(read()).resolves.toMatchObject({
      as_of: now,
      total: null,
      regions: [],
    });
  });

  it('geography: an expired version shows no cell', async () => {
    const h = await published();
    expire(h);
    await expect(readers(h).geography()).resolves.toMatchObject({
      as_of: null,
      total: null,
      regions: [],
    });
  });

  it.each([
    [{ regions: [{ region_code: 'KE' }] }],
    [{ regions: 'KE' }],
    [['KE']],
  ])(
    'geography: stored projection %j is refused, never read as empty',
    async (projection) => {
      const h = await published();
      for (const row of h.tx.alumni_evidence_publications.rows) {
        row.projection = projection;
      }
      await expect(readers(h).geography()).rejects.toMatchObject(
        code('ALUMNI.EVIDENCE.PROJECTION_INVALID'),
      );
    },
  );

  it('AC2 geography reads of different snapshots record different base digests', async () => {
    const h = await build();
    await release(h, geography());
    await readers(h).geography();
    await release(h, { ...geography(), ...correction });
    await readers(h).geography();
    const digests = h.tx.alumni_report_reads.rows.map((r) => r.base_digest);
    expect(new Set(digests).size).toBe(2);
  });

  it('journey: a superseded record is not listed and supports no claim', async () => {
    const h = await build();
    await release(h, journey());
    await release(h, { ...journey(), ...correction });
    const page = await readers(h).journeys();
    expect(page.data.map((row) => row.id)).toEqual([correctionId]);
    expect(page.next_cursor).toBeNull();
  });

  it('journey: an expired version is not listed', async () => {
    const h = await published();
    expire(h);
    await expect(readers(h).journeys()).resolves.toMatchObject({ data: [] });
  });

  it('journey: pages only over records in force', async () => {
    const h = await build();
    for (const [id, surface] of [
      ['a', 'PORTAL'],
      ['b', 'PWA'],
      ['c', 'ANDROID'],
    ]) {
      const base = journey();
      await release(h, {
        ...base,
        id,
        evidence: { ...base.evidence, surface },
      });
    }
    // Unpublished rows between the pages must neither appear nor move a cursor.
    h.tx.alumni_journey_evidence.rows.push({
      ...h.tx.alumni_journey_evidence.rows[0],
      id: 'aa',
    });
    const first = await readers(h).journeys(ctx, { limit: 2 });
    expect(first.data.map((row) => row.id)).toEqual(['a', 'b']);
    expect(first.next_cursor).toBe('b');
    const rest = await readers(h).journeys(ctx, { limit: 2, after: 'b' });
    expect(rest.data.map((row) => row.id)).toEqual(['c']);
    expect(rest.next_cursor).toBeNull();
  });

  it('journey: refuses more subjects than one read can check, never truncates', async () => {
    const h = await published();
    const [row] = h.tx.alumni_evidence_publications.rows.filter(
      (r) => r.family === 'JOURNEY',
    );
    for (let i = 0; i < 500; i += 1) {
      h.tx.alumni_evidence_publications.rows.push({
        ...row,
        subject_key: `journey-${i}`,
      });
    }
    await expect(readers(h).journeys()).rejects.toMatchObject(
      code('ALUMNI.EVIDENCE.TOO_MANY_SUBJECTS'),
    );
  });

  it('a database fault is a failure, never read as nothing in force', async () => {
    const h = await published();
    const fault = new Error('connection lost');
    h.tx.alumni_evidence_publications.findFirst.mockRejectedValue(fault);
    await expect(readers(h).metric()).rejects.toBe(fault);
    await expect(readers(h).geography()).rejects.toBe(fault);
    await expect(readers(h).journeys()).rejects.toBe(fault);
  });

  it.each(['metric', 'geography', 'journeys'] as const)(
    '%s: a closed release is a refusal, never an empty success',
    async (reader) => {
      const h = await build();
      h.admission.isAdmitted.mockResolvedValue(false);
      await expect(readers(h)[reader]()).rejects.toMatchObject(
        code('ALUMNI.EVIDENCE.RELEASE_DISABLED'),
      );
      expect(h.tx.audit_logs.rows).toHaveLength(0);
    },
  );
});

describe.each(otherScopes)('AC4 another %s', (_name, other) => {
  const evidenceTables = (h: Harness) => [
    h.tx.alumni_metric_values,
    h.tx.alumni_geography_projection,
    h.tx.alumni_journey_evidence,
    h.tx.alumni_evidence_submissions,
    h.tx.alumni_evidence_publications,
  ];

  it('reads nothing and writes no evidence', async () => {
    const h = await published();
    const before = evidenceTables(h).map((t) => t.rows.length);
    const audits = h.tx.audit_logs.rows.length;
    await expect(readers(h).metric(other)).rejects.toMatchObject({
      code: ErrorCode.RESOURCE_NOT_FOUND,
    });
    await expect(readers(h).geography(other)).resolves.toMatchObject({
      as_of: null,
      regions: [],
    });
    await expect(readers(h).journeys(other)).resolves.toMatchObject({
      data: [],
    });
    expect(evidenceTables(h).map((t) => t.rows.length)).toEqual(before);
    // The empty geography read is logged in the caller's scope, nowhere else.
    for (const row of [
      ...h.tx.audit_logs.rows.slice(audits),
      ...h.tx.alumni_report_reads.rows,
    ]) {
      expect([row.tenant_id, row.school_id ?? row.organization_id]).toEqual([
        other.tenantId,
        other.organizationId,
      ]);
    }
  });

  it('cannot plant a row under an id in force for this school', async () => {
    const h = await published();
    for (const t of [h.tx.alumni_metric_values, h.tx.alumni_journey_evidence]) {
      t.rows.unshift({
        ...t.rows[0],
        tenant_id: other.tenantId,
        organization_id: other.organizationId,
        numerator: 999,
        journey: 'foreign-journey',
      });
    }
    await expect(readers(h).metric()).resolves.toMatchObject({
      numerator: '12',
    });
    const page = await readers(h).journeys();
    expect(page.data.map((row) => row.journey)).toEqual(['approved-journey']);
  });

  it('every reader query carries the caller tenant and school', async () => {
    const h = await published();
    const tables = [...evidenceTables(h), h.tx.alumni_metric_definitions];
    for (const t of tables) {
      t.findFirst.mockClear();
      t.findMany.mockClear();
    }
    await readers(h).metric();
    await readers(h).geography();
    await readers(h).journeys();
    const queries = tables.flatMap((t) => [
      ...t.findFirst.mock.calls,
      ...t.findMany.mock.calls,
    ]);
    // Definition, publication and value reads across the three readers.
    expect(queries.length).toBeGreaterThanOrEqual(7);
    for (const [query] of queries) {
      expect(query.where).toMatchObject({
        tenant_id: ctx.tenantId,
        organization_id: ctx.organizationId,
      });
    }
  });
});
