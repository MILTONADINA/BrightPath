import type { Prisma } from '@prisma/client';

/** Share response data, not call counts, between independent provider doubles. */
export function creationFromInviteFixture(invite: {
  getMockImplementation():
    | ((email: string, options: { data: Record<string, unknown> }) => unknown)
    | undefined;
}) {
  return jest.fn(
    ({
      email,
      user_metadata,
    }: {
      email: string;
      user_metadata: Record<string, unknown>;
    }) => {
      const response = invite.getMockImplementation();
      if (!response) throw new Error('Create fixture response is unavailable');
      return Promise.resolve(response(email, { data: user_metadata }));
    },
  );
}

/**
 * Like creationFromInviteFixture, but the response echoes this create call's own
 * email and attempt marker with a creation time at or after the reservation, as
 * a real provider create response does. The id still comes from the fixture.
 */
export function echoingCreationFixture(invite: {
  getMockImplementation():
    | ((email: string, options: { data: Record<string, unknown> }) => unknown)
    | undefined;
}) {
  const base = creationFromInviteFixture(invite);
  return jest.fn(
    async (args: { email: string; user_metadata: Record<string, unknown> }) => {
      const response = (await base(args)) as {
        data: { user: Record<string, unknown> | null };
        error: unknown;
      };
      const user = response.data?.user;
      if (!user) return response;
      return {
        ...response,
        data: {
          user: {
            ...user,
            email: args.email,
            created_at: new Date(Date.now() + 1000).toISOString(),
            user_metadata: args.user_metadata,
          },
        },
      };
    },
  );
}

type Metadata = Record<string, Prisma.JsonValue | undefined>;
interface Receipt {
  provisioning_cleanup_claim?: string | null;
  provisioning_identity_attached?: boolean;
  id: string;
  tenant_id: string;
  event_type: string;
  metadata: Metadata;
  resolved: boolean;
}
interface Predicate {
  metadata: { path: string[]; equals: Prisma.JsonValue };
}
interface Update {
  where: {
    provisioning_cleanup_claim?: string | null;
    provisioning_identity_attached?: boolean;
    metadata?: { equals: Metadata };
    id?: string;
    tenant_id?: string;
    event_type?: string | { in: string[] };
    resolved?: boolean;
    AND?: Predicate[];
  };
  data: {
    provisioning_cleanup_claim?: string | null;
    metadata?: Metadata;
    resolved?: boolean;
    event_type?: string;
  };
}

function eventTypeMatches(
  want: string | { in: string[] } | undefined,
  have: string,
): boolean {
  if (want === undefined) return true;
  return typeof want === 'string' ? want === have : want.in.includes(have);
}

/** Enforce the same durable owner/stage/resolved CAS as the saga delegate. */
export function receiptStore(initial?: Receipt) {
  let row = initial;
  const create = jest.fn(({ data }: { data: Receipt }) => {
    if (row) throw new Error('Duplicate receipt');
    row = structuredClone(data);
    return Promise.resolve(row);
  });
  const updateMany = jest.fn(({ where, data }: Update) => {
    if (
      !row ||
      (where.id !== undefined && where.id !== row.id) ||
      (where.tenant_id !== undefined && where.tenant_id !== row.tenant_id) ||
      !eventTypeMatches(where.event_type, row.event_type) ||
      (where.provisioning_cleanup_claim !== undefined &&
        where.provisioning_cleanup_claim !==
          (row.provisioning_cleanup_claim ?? null)) ||
      (where.provisioning_identity_attached !== undefined &&
        where.provisioning_identity_attached !==
          (row.provisioning_identity_attached ?? false)) ||
      (where.metadata !== undefined &&
        JSON.stringify(where.metadata.equals) !==
          JSON.stringify(row.metadata)) ||
      (where.resolved !== undefined && where.resolved !== row.resolved) ||
      where.AND?.some(
        ({ metadata }) => row?.metadata[metadata.path[0]] !== metadata.equals,
      )
    )
      return Promise.resolve({ count: 0 });
    row = { ...row, ...structuredClone(data) };
    return Promise.resolve({ count: 1 });
  });
  return {
    create,
    updateMany,
    current: () => row,
    findFirst: jest.fn(
      ({
        where,
      }: {
        where: {
          id: string;
          provisioning_cleanup_claim: string;
          AND: Predicate[];
        };
      }) =>
        Promise.resolve(
          row &&
            row.id === where.id &&
            !row.resolved &&
            row.provisioning_cleanup_claim ===
              where.provisioning_cleanup_claim &&
            !row.provisioning_identity_attached &&
            where.AND.every(
              ({ metadata }) =>
                row?.metadata[metadata.path[0]] === metadata.equals,
            )
            ? { id: row.id }
            : null,
        ),
    ),
    findMany: jest.fn(
      ({ where }: { where: { event_type: string; resolved: boolean } }) =>
        Promise.resolve(
          row &&
            row.event_type === where.event_type &&
            row.resolved === where.resolved
            ? [structuredClone(row)]
            : [],
        ),
    ),
    count: jest.fn(() => Promise.resolve(row?.resolved ? 0 : 1)),
  };
}
