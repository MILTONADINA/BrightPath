import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { HttpExceptionFilter } from '../../common/filters/http-exception.filter';
import type { VerifiedEvidence } from './evidence-contract';
import {
  Row,
  build,
  buildUnbound,
  correctionId,
  ctx,
  earlier,
  factories,
  families,
  geography,
  journey,
  metric,
  now,
  receiptId,
  release,
  reviewer,
  subjects,
} from './evidence-fixtures.spec';

const code = (value: string) => ({ response: { code: value } });
const otherTenant = {
  ...reviewer,
  tenantId: '10000000-0000-4000-8000-000000000001',
};
const otherSchool = {
  ...reviewer,
  organizationId: '10000000-0000-4000-8000-000000000002',
};

function correction(family: (typeof families)[number]): VerifiedEvidence {
  return {
    ...factories[family](),
    id: correctionId,
    snapshotAt: now,
    supersedesRef: receiptId,
    reason: 'source-correction',
  };
}

describe.each(families)('%s creator to reviewer lifecycle', (family) => {
  it('AC1 the creator submits without any approver and nothing becomes visible', async () => {
    const h = await build(factories[family]());
    h.approvers.isNamedApprover.mockResolvedValue(false);
    await expect(
      h.service.submit(ctx, family, receiptId),
    ).resolves.toMatchObject({ submission_id: receiptId, replayed: false });
    expect(h.tx.alumni_evidence_submissions.rows).toHaveLength(1);
    expect(h.tx.alumni_evidence_publications.rows).toHaveLength(0);
    expect(h.tx.alumni_metric_values.create).not.toHaveBeenCalled();
    expect(h.tx.alumni_geography_projection.createMany).not.toHaveBeenCalled();
    expect(h.tx.alumni_journey_evidence.create).not.toHaveBeenCalled();
  });

  it('AC1 a different school-named approver publishes version 1', async () => {
    const h = await build();
    await expect(release(h, factories[family]())).resolves.toMatchObject({
      version: 1,
      state: 'AVAILABLE',
      replayed: false,
    });
    expect(h.approvers.isNamedApprover).toHaveBeenCalledWith(
      ctx.organizationId,
      family,
      reviewer.actorId,
    );
    expect(h.tx.alumni_evidence_publications.rows[0]).toMatchObject({
      submitted_by: ctx.actorId,
      published_by: reviewer.actorId,
    });
  });

  it('AC1 with no approver named it refuses with what the screen needs', async () => {
    const h = await build(factories[family]());
    await h.service.submit(ctx, family, receiptId);
    h.approvers.isNamedApprover.mockResolvedValue(false);
    await expect(
      h.service.publish(reviewer, family, receiptId),
    ).rejects.toMatchObject({
      response: {
        code: 'ALUMNI.EVIDENCE.NAMED_APPROVER_REQUIRED',
        details: {
          action: 'INVITE_AND_NAME_APPROVER',
          approver_family: family,
          school_id: ctx.organizationId,
        },
      },
    });
    expect(h.tx.alumni_evidence_publications.rows).toHaveLength(0);
  });

  it('AC1 refuses the creator publishing their own work, named or not', async () => {
    const h = await build(factories[family]());
    await h.service.submit(ctx, family, receiptId);
    await expect(
      h.service.publish(ctx, family, receiptId),
    ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.SELF_APPROVAL_REFUSED'));
    expect(h.tx.alumni_evidence_publications.rows).toHaveLength(0);
  });

  it.each([
    ['tenant', otherTenant],
    ['school', otherSchool],
  ])(
    'AC2 another %s cannot publish or read it, and every query is scoped',
    async (_name, stranger) => {
      const h = await build(factories[family]());
      await h.service.submit(ctx, family, receiptId);
      await expect(
        h.service.publish(stranger, family, receiptId),
      ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.UNAVAILABLE'));
      expect(h.tx.alumni_evidence_publications.rows).toHaveLength(0);
      await h.service.publish(reviewer, family, receiptId);
      await expect(
        h.service.readInForce(stranger, family, subjects[family]),
      ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.NOT_IN_FORCE'));
      const queries = [
        h.tx.alumni_evidence_submissions.findFirst,
        h.tx.alumni_evidence_publications.findFirst,
        h.tx.alumni_metric_definitions.findFirst,
      ].flatMap((spy) => spy.mock.calls);
      expect(queries.length).toBeGreaterThan(0);
      for (const [query] of queries) {
        expect(query.where).toHaveProperty('tenant_id');
        expect(query.where).toHaveProperty('organization_id');
      }
    },
  );

  it('AC3 a correction supersedes with a new version and leaves the old one as it was', async () => {
    const h = await build();
    await release(h, factories[family]());
    const first = { ...h.tx.alumni_evidence_publications.rows[0] };
    await expect(release(h, correction(family))).resolves.toMatchObject({
      version: 2,
    });
    expect(h.tx.alumni_evidence_publications.rows).toHaveLength(2);
    expect(h.tx.alumni_evidence_publications.rows[0]).toEqual(first);
    expect(h.tx.alumni_evidence_publications.rows[1]).toMatchObject({
      supersedes_publication_id: first.id,
    });
  });

  it('AC3 refuses a second version that does not name the one in force', async () => {
    const h = await build();
    await release(h, factories[family]());
    await expect(
      release(h, { ...correction(family), supersedesRef: null }),
    ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.VERSION_CONFLICT'));
    expect(h.tx.alumni_evidence_publications.rows).toHaveLength(1);
  });

  it('AC3 refuses a correction whose snapshot is not newer than the one in force', async () => {
    const h = await build();
    await release(h, factories[family]());
    await expect(
      release(h, { ...correction(family), snapshotAt: earlier }),
    ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.STALE_SNAPSHOT'));
  });

  it('AC3 work in flight keeps the policy version it was submitted under', async () => {
    const h = await build(factories[family]());
    await h.service.submit(ctx, family, receiptId);
    const swapped = factories[family]();
    swapped.policy.versionRef = 'policy-v2';
    h.reader.loadVerified.mockResolvedValue(swapped);
    await expect(
      h.service.publish(reviewer, family, receiptId),
    ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.SOURCE_CHANGED'));
    h.reader.loadVerified.mockResolvedValue(factories[family]());
    await h.service.publish(reviewer, family, receiptId);
    expect(h.tx.alumni_evidence_publications.rows[0]).toMatchObject({
      policy_version_ref: 'policy-v1',
    });
  });

  it('AC3 a receipt whose dates changed after submission is a different source', async () => {
    const h = await build(factories[family]());
    await h.service.submit(ctx, family, receiptId);
    h.reader.loadVerified.mockResolvedValue({
      ...factories[family](),
      snapshotAt: now,
    });
    await expect(
      h.service.publish(reviewer, family, receiptId),
    ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.SOURCE_CHANGED'));
    await expect(
      h.service.submit(ctx, family, receiptId),
    ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.REPLAY_CONFLICT'));
  });

  it('AC4 the consumer read returns only the in-force version for the school', async () => {
    const h = await build();
    await release(h, factories[family]());
    await release(h, correction(family));
    const read = await h.service.readInForce(ctx, family, subjects[family]);
    expect(read).toMatchObject({
      version: 2,
      as_of: now,
      state: 'AVAILABLE',
      policy_version_ref: 'policy-v1',
    });
    expect(JSON.stringify(read)).not.toContain('subject-');
    expect(JSON.stringify(read)).not.toContain(reviewer.actorId);
  });

  it('AC4 an expired version is no longer in force and no older one returns', async () => {
    const h = await build();
    await release(h, factories[family]());
    await release(h, correction(family));
    h.tx.alumni_evidence_publications.rows[1].expires_at = now;
    await expect(
      h.service.readInForce(ctx, family, subjects[family]),
    ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.NOT_IN_FORCE'));
  });

  it('AC5 the default bindings refuse every step before any read or write', async () => {
    const h = await build(factories[family]());
    const service = await buildUnbound(h.prisma);
    const refused = code('ALUMNI.EVIDENCE.RELEASE_DISABLED');
    await expect(service.submit(ctx, family, receiptId)).rejects.toMatchObject(
      refused,
    );
    await expect(
      service.publish(reviewer, family, receiptId),
    ).rejects.toMatchObject(refused);
    await expect(
      service.readInForce(ctx, family, subjects[family]),
    ).rejects.toMatchObject(refused);
    expect(h.prisma.$transaction).not.toHaveBeenCalled();
    expect(h.tx.alumni_evidence_publications.findFirst).not.toHaveBeenCalled();
  });
});

it('AC5 no controller or module makes the lifecycle reachable', () => {
  const folder = __dirname;
  const sources = readdirSync(folder).filter(
    (f) => !/\.(spec|test)\.ts$/.test(f),
  );
  expect(sources.length).toBeGreaterThan(0);
  for (const file of sources)
    expect(readFileSync(resolve(folder, file), 'utf8')).not.toMatch(
      /@(Controller|Module|Get|Post)\(/,
    );
  expect(
    readFileSync(resolve(folder, '../alumni-outcomes.module.ts'), 'utf8'),
  ).not.toContain('governed-evidence');
});

it('AC1 the approver prompt survives the real exception filter', async () => {
  const h = await build(metric());
  await h.service.submit(ctx, 'METRIC_VALUES', receiptId);
  h.approvers.isNamedApprover.mockResolvedValue(false);
  const refusal = await h.service
    .publish(reviewer, 'METRIC_VALUES', receiptId)
    .catch((error: unknown) => error);
  let body: Row = {};
  const response = {
    status: () => response,
    json: (value: Row) => {
      body = value;
      return response;
    },
    setHeader: () => response,
    getHeader: () => undefined,
  };
  const request = { url: '/x', method: 'POST', headers: {} };
  new HttpExceptionFilter().catch(
    refusal,
    new ExecutionContextHost([request, response]),
  );
  expect(JSON.stringify(body)).toContain('INVITE_AND_NAME_APPROVER');
  expect(JSON.stringify(body)).toContain(
    'ALUMNI.EVIDENCE.NAMED_APPROVER_REQUIRED',
  );
});

it('AC1 publication also needs the policy publisher to be named', async () => {
  const h = await build(metric());
  await h.service.submit(ctx, 'METRIC_VALUES', receiptId);
  h.approvers.isNamedApprover.mockImplementation(
    async (_school: string, _family: string, person: string) =>
      person === reviewer.actorId,
  );
  await expect(
    h.service.publish(reviewer, 'METRIC_VALUES', receiptId),
  ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.NAMED_APPROVER_REQUIRED'));
});

it('AC4 a withheld geography correction is in force and shows no cells', async () => {
  const h = await build();
  await release(h, geography());
  const small = {
    ...geography(),
    id: correctionId,
    snapshotAt: now,
    supersedesRef: receiptId,
    members: geography().members.slice(0, 9),
  };
  await expect(release(h, small)).resolves.toMatchObject({
    version: 2,
    state: 'WITHHELD',
  });
  await expect(
    h.service.readInForce(ctx, 'GEOGRAPHY', 'COUNTRY:'),
  ).resolves.toMatchObject({ version: 2, state: 'WITHHELD', data: null });
});

it.each([
  ['killed', { kill_switch_engaged: true }],
  ['withdrawn', { state: 'WITHDRAWN' }],
])(
  'AC4 a %s metric definition takes its value out of force',
  async (_n, change) => {
    const h = await build();
    await release(h, metric());
    Object.assign(h.definition, change);
    await expect(
      h.service.readInForce(ctx, 'METRIC_VALUES', metric().metricId),
    ).rejects.toMatchObject(code('ALUMNI.EVIDENCE.NOT_IN_FORCE'));
  },
);

it('AC4 the journey read carries the evidence mode and no personal field', async () => {
  const h = await build();
  await release(h, journey());
  await expect(
    h.service.readInForce(ctx, 'JOURNEY', 'approved-journey:PORTAL'),
  ).resolves.toMatchObject({
    data: {
      journey: 'approved-journey',
      surface: 'PORTAL',
      mode: 'CONNECTED_ONLY',
      admitted_in_profile: 'profile-v1',
    },
  });
});
