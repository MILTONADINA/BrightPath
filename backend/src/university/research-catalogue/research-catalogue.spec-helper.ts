import { Prisma } from '@prisma/client';

/**
 * In-memory stand-in for the two catalogue tables, honouring the `where`,
 * `include`, `orderBy` and `cursor` shapes the catalogue uses, so a missing
 * tenant or school predicate shows up as another scope's row.
 */
export const TENANT = '11111111-1111-4111-8111-111111111111';
export const OTHER_TENANT = '22222222-2222-4222-8222-222222222222';
export const SCHOOL = '33333333-3333-4333-8333-333333333333';
export const OTHER_SCHOOL = '44444444-4444-4444-8444-444444444444';
export const APPROVER = '55555555-5555-4555-8555-555555555555';
export const intent = (n: number) =>
  `66666666-6666-4666-8666-${String(n).padStart(12, '0')}`;

export type Row = Record<string, unknown> & { id: string };

function matches(
  row: Row,
  where: Record<string, unknown>,
  db: FakeDb,
): boolean {
  return Object.entries(where).every(([key, expected]) => {
    if (key === 'OR') {
      return (expected as Record<string, unknown>[]).some((part) =>
        matches(row, part, db),
      );
    }
    if (key === 'research_family_activation_revocations') {
      expect(expected).toEqual({ is: null });
      return !db.revocations.some((r) => r.activation_id === row.id);
    }
    const actual = row[key];
    if (
      expected &&
      typeof expected === 'object' &&
      !(expected instanceof Date)
    ) {
      const { gt, lte } = expected as { gt?: Date; lte?: Date };
      if (!(actual instanceof Date)) return false;
      return gt ? actual > gt : actual <= (lte as Date);
    }
    return actual === expected;
  });
}

interface ReadArgs {
  where: Record<string, unknown>;
  include?: { research_family_activation_revocations?: boolean };
  cursor?: { id: string };
  skip?: number;
  take?: number;
}

export class FakeDb {
  drafts: Row[] = [];
  research_family_drafts = this.table(() => this.drafts);
  activations: Row[] = [];
  revocations: Row[] = [];
  now = new Date('2027-01-04T08:00:00.000Z');
  private sequence = 0;

  private id(): string {
    this.sequence += 1;
    return `77777777-7777-4777-8777-${String(this.sequence).padStart(12, '0')}`;
  }

  private hydrate(row: Row, args: ReadArgs) {
    if (!args.include?.research_family_activation_revocations)
      return { ...row };
    return {
      ...row,
      research_family_activation_revocations:
        this.revocations.find((r) => r.activation_id === row.id) ?? null,
    };
  }

  private read(rows: Row[], args: ReadArgs) {
    let found = rows
      .filter((row) => matches(row, args.where, this))
      .sort(
        (a, b) =>
          Number(b.activated_at ?? 0) - Number(a.activated_at ?? 0) ||
          b.id.localeCompare(a.id),
      );
    if (args.cursor) {
      const at = found.findIndex((row) => row.id === args.cursor?.id);
      found = at < 0 ? [] : found.slice(at + (args.skip ?? 0));
    }
    return found
      .slice(0, args.take ?? found.length)
      .map((row) => this.hydrate(row, args));
  }

  private table(rows: () => Row[]) {
    return {
      findFirst: jest.fn((args: ReadArgs) =>
        Promise.resolve(this.read(rows(), args)[0] ?? null),
      ),
      findMany: jest.fn((args: ReadArgs) =>
        Promise.resolve(this.read(rows(), args)),
      ),
      create: jest.fn(
        ({
          data,
          include,
        }: {
          data: object;
          include?: ReadArgs['include'];
        }) => {
          if (
            'intent_id' in data &&
            'tenant_id' in data &&
            rows().some(
              (row) =>
                row.tenant_id === data.tenant_id &&
                row.intent_id === data.intent_id,
            )
          )
            throw new Prisma.PrismaClientKnownRequestError('duplicate intent', {
              code: 'P2002',
              clientVersion: 'test',
            });
          const row = { revoked_at: null, ...data, id: this.id() } as Row;
          rows().push(row);
          return Promise.resolve(this.hydrate(row, { where: {}, include }));
        },
      ),
    };
  }

  research_family_activations = this.table(() => this.activations);
  research_family_activation_revocations = this.table(() => this.revocations);
  $executeRaw = jest.fn(() => Promise.resolve(1));
  /** false = the session's proof has run out. */
  proven = true;
  $queryRaw = jest.fn((query?: Prisma.Sql | TemplateStringsArray) =>
    Promise.resolve(
      query && 'sql' in query && query.sql.includes('auth_mfa_elevations')
        ? this.elevation()
        : [{ now: this.now }],
    ),
  );
  elevation() {
    return this.proven
      ? [{ factor_id: 'factor', elevated_at: this.now, principal_epoch: 0 }]
      : [];
  }
  $transaction = jest.fn((work: (tx: FakeDb) => unknown) =>
    Promise.resolve(work(this)),
  );
}
