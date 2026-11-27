import { ErrorCode } from '../../common/errors/error-codes';
import { assertAcceptedAttachments } from './message-attachment-accept.helper';

/**
 * features/feature-31 FR-027 attachment failure, owner requirement BP-FILE-ATTACH-001
 * (BP-FILE-ATTACH-AC-001: a rejected, quarantined or expired object and a
 * cross-tenant object cannot attach). The record-boundaries message paths (direct
 * and class) accept an attachment only when it is a conclusively USABLE file of the
 * sender's tenant. The double is an in-memory file_records table that evaluates the
 * helper's own where clause, so dropping a predicate changes the outcome.
 */

type FileRow = {
  id: string;
  tenant_id: string;
  uploaded_by: string;
  category: string;
  deleted_at: Date | null;
  lifecycle_state: string;
};

const TENANT = 't-own';
const OTHER_TENANT = 't-other';
const SENDER = 'teacher-1';

const NON_USABLE = [
  'RESERVED',
  'QUARANTINED',
  'SCAN_PENDING',
  'REJECTED',
  'EXPIRED',
  'CLEANUP_PENDING',
  'PURGED',
  'CONFLICT',
] as const;

function file(id: string, overrides: Partial<FileRow> = {}): FileRow {
  return {
    id,
    tenant_id: TENANT,
    uploaded_by: SENDER,
    category: 'chat_attachment',
    deleted_at: null,
    lifecycle_state: 'USABLE',
    ...overrides,
  };
}

function db(rows: FileRow[]) {
  return {
    file_records: {
      findMany: jest.fn(
        async ({
          where,
          take,
        }: {
          where: Record<string, unknown>;
          take: number;
        }) =>
          rows
            .filter((row) =>
              Object.entries(where).every(([key, value]) => {
                const actual = row[key as keyof FileRow];
                if (value && typeof value === 'object' && 'in' in value) {
                  return (value as { in: unknown[] }).in.includes(actual);
                }
                return actual === value;
              }),
            )
            .slice(0, take)
            .map((row) => ({ id: row.id })),
      ),
    },
  };
}

describe('record-boundaries message attachments: only a USABLE file of the sender tenant attaches (BP-FILE-ATTACH-001 lifecycle)', () => {
  it('accepts a USABLE chat attachment of the sender in the owning tenant', async () => {
    await expect(
      assertAcceptedAttachments(db([file('f-ok')]) as never, TENANT, SENDER, [
        'f-ok',
      ]),
    ).resolves.toEqual(['f-ok']);
  });

  it.each(NON_USABLE)(
    'refuses a %s file for the owning tenant, and the whole message with it',
    async (state) => {
      const rows = [file('f-ok'), file('f-bad', { lifecycle_state: state })];
      await expect(
        assertAcceptedAttachments(db(rows) as never, TENANT, SENDER, [
          'f-ok',
          'f-bad',
        ]),
      ).rejects.toMatchObject({
        code: ErrorCode.MESSAGE_ATTACHMENT_NOT_ACCEPTED,
      });
      await expect(
        assertAcceptedAttachments(db(rows) as never, TENANT, SENDER, ['f-bad']),
      ).rejects.toMatchObject({
        code: ErrorCode.MESSAGE_ATTACHMENT_NOT_ACCEPTED,
      });
    },
  );

  it('refuses another tenant file identically, even when it is USABLE', async () => {
    const rows = [
      file('f-foreign', { tenant_id: OTHER_TENANT }),
      file('f-foreign-q', {
        tenant_id: OTHER_TENANT,
        lifecycle_state: 'QUARANTINED',
      }),
      file('f-own-q', { lifecycle_state: 'QUARANTINED' }),
    ];
    const outcomes = await Promise.all(
      ['f-foreign', 'f-foreign-q', 'f-own-q'].map((id) =>
        assertAcceptedAttachments(db(rows) as never, TENANT, SENDER, [id]).then(
          () => 'accepted',
          (err: { code?: string; message?: string }) =>
            `${err.code}|${err.message}`,
        ),
      ),
    );
    // Same code and same message for a foreign file and an own non-usable file:
    // the refusal does not reveal that the other tenant holds the id.
    expect(new Set(outcomes).size).toBe(1);
    expect(outcomes[0]).toContain(ErrorCode.MESSAGE_ATTACHMENT_NOT_ACCEPTED);
  });
});
