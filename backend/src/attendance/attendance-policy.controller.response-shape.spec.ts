import { selectHonouringPrisma } from '../common/testing/prisma-select.spec-helper';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { ACTOR, ORG, TENANT } from './attendance-commit-fixture.spec-helper';
import { AttendancePolicyController } from './attendance-policy.controller';
import { AttendancePolicyService } from './attendance-policy.service';

const CREATED_AT = new Date('2026-11-01T08:00:00.000Z');

/** A whole attendance_policy_versions row (every column of schema.prisma). */
const policyRow = (version_no: number, over: Record<string, unknown> = {}) => ({
  id: `5555555${version_no}-5555-4555-8555-555555555555`,
  tenant_id: TENANT,
  organization_id: ORG,
  version_no,
  status: 'published',
  configuration: {
    sessions: [{ id: 'morning' }],
    statuses: ['PRESENT', 'ABSENT'],
    correction_window_days: 7,
  },
  published_by: ACTOR,
  published_at: CREATED_AT,
  created_at: CREATED_AT,
  draft_intent_id: null,
  publish_intent_id: null,
  ...over,
});

/** INV-CONTRACT-023: the policy list publishes what `listPolicies` returns. */
describe('INV-CONTRACT-023 attendance policy page matches its published DTO', () => {
  it('list: a page with a cursor holding a published and a bare draft, then the last page', async () => {
    const findMany = jest
      .fn()
      .mockResolvedValueOnce([
        policyRow(3, {
          status: 'draft',
          configuration: null,
          published_by: null,
          published_at: null,
        }),
        policyRow(2),
        policyRow(1),
      ])
      .mockResolvedValueOnce([policyRow(1, { status: 'superseded' })]);
    const prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({
          tenant_id: TENANT,
          organization_id: ORG,
          school_id: null,
        }),
      },
      attendance_policy_versions: { findMany },
    };
    const service = new AttendancePolicyService(
      selectHonouringPrisma(prisma) as never,
      {} as never,
    );
    const scope = { tenantWide: false, organizationIds: [ORG] };
    const first = await service.list(ACTOR, TENANT, scope, { limit: 2 });
    const last = await service.list(ACTOR, TENANT, scope, {
      limit: 2,
      before_version_no: Number(first.meta.nextCursor),
    });
    expect(first.meta.nextCursor).toBe('2');
    expect(first.data[0].configuration).toBeNull();
    expect(last.meta.nextCursor).toBeNull();
    const mismatches = [first, last].flatMap((body) =>
      routeResponseMismatches(AttendancePolicyController, 'list', body),
    );
    expect(mismatches).toEqual([]);
  });
});
