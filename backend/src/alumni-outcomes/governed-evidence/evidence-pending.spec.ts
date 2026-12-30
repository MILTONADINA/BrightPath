/** J177-a, J178-a, J179-a (features/feature-49 "Evidence routes"). */
import { prismaClientDouble } from '../../common/testing/prisma-double.spec-helper';
import type { AlumniOutcomesContext } from '../alumni-outcomes-scope.helper';
import { GovernedAlumniEvidenceService } from './governed-alumni-evidence.service';

const ctx = {
  tenantId: '11111111-1111-4111-8111-111111111111',
  organizationId: '22222222-2222-4222-8222-222222222222',
  actorId: '33333333-3333-4333-8333-333333333333',
} as AlumniOutcomesContext;

const row = (id: string, submitted_by: string) => ({
  id,
  subject_key: 'metric-1',
  reason: 'annual',
  policy_version_ref: 'policy-1',
  snapshot_at: new Date('2026-01-01T00:00:00Z'),
  expires_at: new Date('2099-01-01T00:00:00Z'),
  submitted_by,
});

function build(admitted: boolean, rows: unknown[] = []) {
  const $queryRaw = jest.fn(async () => rows);
  const service = new GovernedAlumniEvidenceService(
    prismaClientDouble({ $queryRaw }),
    undefined,
    undefined,
    { isAdmitted: () => Promise.resolve(admitted) },
  );
  return { service, $queryRaw };
}

it('refuses before any read when the release is closed', async () => {
  const { service, $queryRaw } = build(false);
  await expect(
    service.pendingSubmissions(ctx, 'METRIC_VALUES', {}),
  ).rejects.toMatchObject({
    response: { code: 'ALUMNI.EVIDENCE.RELEASE_DISABLED' },
  });
  expect($queryRaw).not.toHaveBeenCalled();
});

it('pages unpublished, unexpired submissions of the caller school only', async () => {
  const { service, $queryRaw } = build(true, [
    row('a', ctx.actorId),
    row('b', 'other'),
    row('c', 'other'),
  ]);
  const page = await service.pendingSubmissions(ctx, 'GEOGRAPHY', { limit: 2 });
  expect(page.next_cursor).toBe('b');
  expect(page.data).toEqual([
    expect.objectContaining({ submission_id: 'a', submitted_by_me: true }),
    expect.objectContaining({ submission_id: 'b', submitted_by_me: false }),
  ]);
  expect(page.data[0]).not.toHaveProperty('submitted_by');
  const [text, ...values] = $queryRaw.mock.calls[0] as unknown as [
    TemplateStringsArray,
    ...unknown[],
  ];
  const sql = text.join('?');
  expect(sql).toMatch(/s\.tenant_id = \?::uuid/);
  expect(sql).toMatch(/s\.organization_id = \?::uuid/);
  expect(sql).toMatch(/NOT EXISTS[\s\S]*alumni_evidence_publications/);
  expect(sql).toMatch(/s\.expires_at > \?/);
  expect(sql).toContain('LIMIT ?');
  expect(values).toEqual(
    expect.arrayContaining([
      ctx.tenantId,
      ctx.organizationId,
      'GEOGRAPHY',
      3,
    ]),
  );
});
