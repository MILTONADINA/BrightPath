import { ForbiddenException } from '@nestjs/common';
import { encodeCreatedAtCursor } from '../../common/keyset-pagination.helper';
import {
  LIST_CAPABILITY,
  listModerationCases,
} from './comm-moderation-case-list.helper';
import {
  COMM_MODERATION_CASE_PAGE_DEFAULT,
  COMM_MODERATION_CASE_PAGE_MAX,
} from './comm-moderation-case-list.dto';
import type { CommCapabilityRequest } from '../outbox/comm-capability-grants';
import {
  atCaseSchool,
  withCaseSchool,
} from './comm-moderation-school.spec-helper';

/**
 * features/feature-09 FR-011 (BP-COMMS-MODERATION-TRIAGE-AC-001) and US-09.2. The case
 * list is a separate capability (deny by default), a conflicted actor (reporter or
 * author of the reported message) never sees the case, the projection carries no
 * content and no actor id, and the page is keyset-bounded (default 25, max 100).
 */
const TENANT = '11111111-1111-4111-8111-111111111111';
const TRIAGER = '22222222-2222-4222-8222-222222222222';
const CASE_A = '33333333-3333-4333-8333-333333333331';
const CASE_B = '33333333-3333-4333-8333-333333333332';

interface RawCall {
  sql: string;
  values: unknown[];
}

function prismaWith(
  rows: Array<Record<string, unknown>>,
  steps: unknown[] = [],
) {
  const calls: RawCall[] = [];
  return withCaseSchool({
    calls,
    $queryRaw: jest.fn(
      async (strings: TemplateStringsArray, ...values: unknown[]) => {
        // Nested Prisma.sql fragments (the cursor) carry their own bound values.
        calls.push({
          sql: strings.join('?'),
          values: values.flatMap((v) =>
            v && typeof v === 'object' && 'values' in v
              ? (v as { values: unknown[] }).values
              : [v],
          ),
        });
        return rows;
      },
    ),
    comm_moderation_steps: {
      findMany: jest.fn().mockResolvedValue(steps),
    },
  });
}

const granted = (capabilities: string[]) =>
  atCaseSchool({
    isGranted: jest.fn(async (req: CommCapabilityRequest) =>
      capabilities.includes(req.capability),
    ),
  });

function caseRow(id: string, at: string) {
  return {
    id,
    conversation_id: `conversation-${id}`,
    purpose: 'safeguarding',
    reason_code: 'harassment',
    evidence_digest: `digest-${id}`,
    created_at: new Date(at),
  };
}

describe('FR-011 moderation case list', () => {
  it('refuses without the triage capability and reads nothing', async () => {
    const prisma = prismaWith([]);
    await expect(
      listModerationCases(prisma as never, granted([]), TENANT, TRIAGER, {}),
    ).rejects.toThrow(ForbiddenException);
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('a different capability (view, decide) does not admit the list', async () => {
    const prisma = prismaWith([]);
    await expect(
      listModerationCases(
        prisma as never,
        granted([
          'communication.moderation.view',
          'communication.moderation.decide',
        ]),
        TENANT,
        TRIAGER,
        {},
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('excludes conflicted cases inside the tenant-predicated query', async () => {
    const prisma = prismaWith([]);
    await listModerationCases(
      prisma as never,
      granted([LIST_CAPABILITY]),
      TENANT,
      TRIAGER,
      {},
    );
    const [call] = prisma.calls;
    expect(call.sql).toContain('r.tenant_id =');
    expect(call.sql).toContain('r.reporter_id <>');
    expect(call.sql).toContain('m.sender_id <>');
    expect(call.values).toEqual(
      expect.arrayContaining([
        TENANT,
        TRIAGER,
        COMM_MODERATION_CASE_PAGE_DEFAULT + 1,
      ]),
    );
  });

  it('returns the minimum projection with the derived state', async () => {
    const prisma = prismaWith([caseRow(CASE_A, '2026-11-10T00:00:00Z')], [
      { report_id: CASE_A, seq: 1, kind: 'TRIAGE', outcome: 'accept' },
      { report_id: CASE_A, seq: 2, kind: 'DECISION', outcome: 'violation' },
    ] as never);
    const page = await listModerationCases(
      prisma as never,
      granted([LIST_CAPABILITY]),
      TENANT,
      TRIAGER,
      {},
    );
    expect(page.data).toEqual([
      {
        report_id: CASE_A,
        state: 'decided_violation',
        purpose: 'safeguarding',
        reason_code: 'harassment',
        evidence_digest: `digest-${CASE_A}`,
        reported_at: new Date('2026-11-10T00:00:00Z'),
      },
    ]);
    expect(Object.keys(page.data[0])).not.toEqual(
      expect.arrayContaining(['reporter_id']),
    );
    expect(prisma.comm_moderation_steps.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: TENANT, report_id: { in: [CASE_A] } },
      }),
    );
  });

  it('pages by keyset and clamps the limit to 100', async () => {
    const rows = [
      caseRow(CASE_A, '2026-11-10T00:00:00Z'),
      caseRow(CASE_B, '2026-11-09T00:00:00Z'),
    ];
    const prisma = prismaWith(rows);
    const page = await listModerationCases(
      prisma as never,
      granted([LIST_CAPABILITY]),
      TENANT,
      TRIAGER,
      { limit: 1 },
    );
    expect(page.data.map((c) => c.report_id)).toEqual([CASE_A]);
    expect(page.meta).toEqual({
      limit: 1,
      hasMore: true,
      nextCursor: encodeCreatedAtCursor({
        id: CASE_A,
        created_at: rows[0].created_at,
      }),
    });

    const next = prismaWith([]);
    await listModerationCases(
      next as never,
      granted([LIST_CAPABILITY]),
      TENANT,
      TRIAGER,
      { limit: 500, after: page.meta.nextCursor ?? undefined },
    );
    expect(next.calls[0].values).toEqual(
      expect.arrayContaining([CASE_A, COMM_MODERATION_CASE_PAGE_MAX + 1]),
    );
  });
});
