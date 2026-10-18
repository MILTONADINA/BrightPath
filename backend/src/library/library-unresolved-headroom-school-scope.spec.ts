import { PrismaService } from '../prisma/prisma.service';
import { unresolvedLedgerMinor } from './library-fine-ledger.helper';
import { double } from '../../test/support/test-double';

const TENANT = '11111111-1111-4111-8111-111111111111';
const SCHOOL_A = '33333333-3333-4333-8333-333333333333';
const SCHOOL_B = '44444444-4444-4444-8444-444444444444';
const INTENT_X = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const OTHER_INTENT = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

interface Stored {
  tenant_id: string;
  organization_id: string;
  intent_id: string;
}

function fakePrisma(stored: Stored[]) {
  const pending = {
    action: 'library.ledger.pending',
    changes: {
      organization_id: SCHOOL_A,
      intent_id: INTENT_X,
      effect: 'POST_OBLIGATION',
      source_id: 'src-1',
      source_kind: 'LOAN',
      binding_digest: 'digest-x',
      amount_minor: 700,
    },
  };
  return double<PrismaService>({
    audit_logs: { findMany: jest.fn(async () => [pending]) },
    library_fine_obligations: {
      findMany: jest.fn(async ({ where }: { where: Record<string, unknown> }) =>
        stored.filter(
          (row) =>
            row.tenant_id === where.tenant_id &&
            (where.organization_id === undefined ||
              row.organization_id === where.organization_id) &&
            (where.intent_id as { in: string[] }).in.includes(row.intent_id),
        ),
      ),
    },
  });
}

const scope = {
  tenantId: TENANT,
  organizationId: SCHOOL_A,
  sourceKind: 'LOAN',
  sourceId: 'src-1',
  exceptIntentId: OTHER_INTENT,
};

describe('unresolved ledger headroom reads obligations per school (INV-TENANCY-002)', () => {
  it("does not let school B's obligation with the same intent id remove school A's pending amount", async () => {
    const prisma = fakePrisma([
      { tenant_id: TENANT, organization_id: SCHOOL_B, intent_id: INTENT_X },
    ]);
    await expect(unresolvedLedgerMinor(prisma, scope)).resolves.toBe(700);
  });

  it("still discounts school A's own stored obligation for that intent", async () => {
    const prisma = fakePrisma([
      { tenant_id: TENANT, organization_id: SCHOOL_A, intent_id: INTENT_X },
    ]);
    await expect(unresolvedLedgerMinor(prisma, scope)).resolves.toBe(0);
  });
});
