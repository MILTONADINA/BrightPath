import { LegacyCredentialInventoryService } from './legacy-credential-inventory.service';
import { liveOperatorReads } from '../../auth/live-operator.spec-helper';
import { ReceiptSecretRefusedError } from './evidence-receipt-filter.helper';

const RUN = '11111111-2222-4333-8444-555555555555';
const OPERATOR = '99999999-2222-4333-8444-555555555555';

function prismaWith(
  present: string[],
  privs: unknown[],
  counts = { password_hash: BigInt(4), two_factor_secret: BigInt(0) },
) {
  const queryRaw = jest.fn((strings: TemplateStringsArray) => {
    const sql = strings.join('?');
    if (sql.includes('information_schema.columns')) {
      return Promise.resolve(present.map((column_name) => ({ column_name })));
    }
    if (sql.includes('column_privileges')) return Promise.resolve(privs);
    if (sql.includes('pg_class')) return Promise.resolve([{ enabled: true }]);
    if (sql.includes('WHERE password_hash IS NOT NULL'))
      return Promise.resolve([{ n: counts.password_hash }]);
    return Promise.resolve([{ n: counts.two_factor_secret }]);
  });
  return {
    // INV-AUTHZ-350: the operator running the step holds a live grant.
    ...liveOperatorReads(OPERATOR),
    $queryRaw: queryRaw,
    user_roles: {
      findMany: jest.fn().mockResolvedValue([{ role: 'platform_admin' }]),
    },
  };
}

describe('BPA-SESSION-CUSTODY FR-007 / US-34.3 operator inventory run', () => {
  it('retains presence, ACL and counts only, records one receipt keyed by run id', async () => {
    const prisma = prismaWith(
      ['password_hash', 'two_factor_secret'],
      [
        {
          column_name: 'password_hash',
          grantee: 'postgres',
          privilege_type: 'SELECT',
        },
      ],
    );
    const receipts = { record: jest.fn().mockResolvedValue({ id: 'rec-1' }) };
    const svc = new LegacyCredentialInventoryService(
      prisma as never,
      receipts as never,
    );
    const out = await svc.run({ runId: RUN, operatorId: OPERATOR });
    expect(out.receiptId).toBe('rec-1');
    expect(
      out.receipt.columns.map((c) => [c.column, c.present, c.non_null_count]),
    ).toEqual([
      ['password_hash', true, 4],
      ['two_factor_secret', true, 0],
    ]);
    expect(out.receipt.threat.assessment).toBe('SERVER_ONLY');
    expect(receipts.record).toHaveBeenCalledWith(
      {
        runId: RUN,
        claim: 'LEGACY_CREDENTIAL_INVENTORY',
        status: 'RECORDED',
        evidenceIds: [],
        evidenceDigest: out.digest,
      },
      expect.objectContaining({
        eventType: 'LEGACY_INVENTORY_RUN',
        actorId: OPERATOR,
      }),
    );
    // No statement selects a column value: only counts and catalogue facts.
    for (const call of prisma.$queryRaw.mock.calls) {
      const sql = (call[0] as TemplateStringsArray).join('?');
      expect(sql).not.toMatch(/SELECT\s+(password_hash|two_factor_secret)\b/i);
    }
  });

  it('a dropped column is reported absent and never counted', async () => {
    const prisma = prismaWith([], []);
    const receipts = { record: jest.fn().mockResolvedValue({ id: 'rec-2' }) };
    const out = await new LegacyCredentialInventoryService(
      prisma as never,
      receipts as never,
    ).run({ runId: RUN, operatorId: OPERATOR });
    expect(out.receipt.threat.assessment).toBe('ABSENT');
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(3);
  });

  it('a canary reaching the receipt is refused and nothing is recorded', async () => {
    const prisma = prismaWith(
      ['password_hash'],
      [
        {
          column_name: 'password_hash',
          grantee: 'canary-role-34-secret',
          privilege_type: 'SELECT',
        },
      ],
    );
    const receipts = { record: jest.fn() };
    const svc = new LegacyCredentialInventoryService(
      prisma as never,
      receipts as never,
    );
    await expect(
      svc.run({
        runId: RUN,
        operatorId: OPERATOR,
        canaries: ['canary-role-34-secret'],
      }),
    ).rejects.toBeInstanceOf(ReceiptSecretRefusedError);
    expect(receipts.record).not.toHaveBeenCalled();
  });

  it('generates a run id when none is given', async () => {
    const receipts = { record: jest.fn().mockResolvedValue({ id: 'r' }) };
    const out = await new LegacyCredentialInventoryService(
      prismaWith([], []) as never,
      receipts as never,
    ).run({ operatorId: OPERATOR });
    expect(out.receipt.run_id).toMatch(/^[0-9a-f-]{36}$/);
  });
});
