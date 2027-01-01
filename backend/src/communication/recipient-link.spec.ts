import { SCHOOL_GRANT_DOOR_KEY } from '../auth/role-grants/school-grant-door.helper';
import {
  fakeCommIntents,
  nextIntent,
} from './comm-mutation-intent.spec-helper';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import { ROLES_KEY, UserRole } from '../auth/roles.decorator';
import { RecipientLinkService } from './recipient-link.service';
import { nextRecipientLinkState } from './recipient-link-rules.helper';
import { RecipientLinkController } from './recipient-link.controller';

// The grant re-read and the guardian-link rule are proved through the route in
// recipient-link-stored-grant.FR-015.http.spec.ts; this file is about the rest.
jest.mock('./recipient-link-grant.helper', () => ({
  assertDispatchGrantNow: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./recipient-link-guardian.helper', () => ({
  GUARDIAN_LIMIT: 100,
  linkableGuardians: jest.fn((_db, _tenant, _learner) =>
    Promise.resolve({ has: () => true }),
  ),
}));

/**
 * features/feature-09 FR-015 (BP-COMMS-RECIPIENT-LINK-001, BP-COMMS-RECIPIENT-LINK-AC-001).
 * A stored address or a guardian link never subscribes a person. Dispatch is
 * allowed only while the purpose-specific relationship is active and its interval
 * covers the instant the dispatch is rechecked.
 */

const TENANT = '11111111-1111-4111-8111-111111111111';
const ACTOR = '44444444-4444-4444-8444-444444444444';
const LEARNER = '55555555-5555-4555-8555-555555555555';
const GUARDIAN = '66666666-6666-4666-8666-666666666666';
const LINK_INTENT = '7c3d4e5f-6071-4182-9a93-a4b5c6d7e8f9';
const LINK_ID = '8d4e5f60-7182-4293-8aa4-b5c6d7e8f90a';
const FROM = '2026-01-01T00:00:00.000Z';
const ALL_SCHOOLS = { tenantWide: true, organizationIds: [] as string[] };

interface Row {
  id: string;
  tenant_id: string;
  learner_ref: string;
  person_ref: string;
  purpose: string;
  state: string;
  effective_from: Date;
  effective_to: Date | null;
  version: number;
  intent_id: string;
  request_digest: string;
}

function baseRow(overrides: Partial<Row> = {}): Row {
  return {
    id: LINK_ID,
    tenant_id: TENANT,
    learner_ref: LEARNER,
    person_ref: GUARDIAN,
    purpose: 'guardian_messaging',
    state: 'established',
    effective_from: new Date(FROM),
    effective_to: null,
    version: 1,
    intent_id: LINK_INTENT,
    request_digest: 'a'.repeat(64),
    ...overrides,
  };
}

/** An in-memory relationship table honouring the predicates the service writes. */
function harness(options: { rows?: Row[]; learnerInScope?: boolean } = {}) {
  const rows: Row[] = [...(options.rows ?? [])];
  const matches = (row: Row, where: Record<string, unknown>): boolean =>
    Object.entries(where).every(([key, value]) => {
      if (key === 'OR') {
        return (value as Record<string, unknown>[]).some((clause) =>
          matches(row, clause),
        );
      }
      const actual: unknown = row[key as keyof Row];
      if (value && typeof value === 'object' && !(value instanceof Date)) {
        const op = value as Record<string, unknown>;
        if ('in' in op) return (op.in as unknown[]).includes(actual);
        if ('gt' in op) return (actual as Date) > (op.gt as Date);
        if ('lte' in op) return (actual as Date) <= (op.lte as Date);
      }
      return actual === value;
    });
  const comm = {
    findFirst: jest.fn(
      async (args: { where: Record<string, unknown> }) =>
        rows.find((row) => matches(row, args.where)) ?? null,
    ),
    create: jest.fn(async (args: { data: Record<string, unknown> }) => {
      const row = baseRow({
        ...(args.data as Partial<Row>),
        id: `link-${rows.length + 1}`,
        effective_to: null,
        version: 1,
      });
      rows.push(row);
      return row;
    }),
    updateMany: jest.fn(
      async (args: {
        where: Record<string, unknown>;
        data: Record<string, unknown>;
      }) => {
        const target = rows.find((row) => matches(row, args.where));
        if (!target) return { count: 0 };
        Object.assign(target, {
          state: args.data.state,
          effective_to: args.data.effective_to,
          version: target.version + 1,
        });
        return { count: 1 };
      },
    ),
  };
  const tx = {
    // FR-015: establish takes the learner row lock (FOR UPDATE) first.
    $queryRaw: jest.fn(async () => [{ id: LEARNER }]),
    comm_recipient_relationships: comm,
    audit_logs: { create: jest.fn() },
    comm_mutation_intents: fakeCommIntents(),
  };
  const prisma = {
    $transaction: jest.fn(async (fn: (client: typeof tx) => unknown) => fn(tx)),
    comm_recipient_relationships: comm,
    students: {
      findFirst: jest.fn(async () =>
        options.learnerInScope === false ? null : { id: LEARNER },
      ),
    },
    guardians: { findFirst: jest.fn(async () => ({ id: GUARDIAN })) },
    audit_logs: tx.audit_logs,
  };
  const service = new RecipientLinkService(prisma as never);
  return { prisma, tx, service, rows, comm };
}

const ESTABLISH = {
  intent_id: LINK_INTENT,
  learner_ref: LEARNER,
  person_ref: GUARDIAN,
  purpose: 'guardian_messaging' as const,
  effective_from: FROM,
};

describe('BP-COMMS-RECIPIENT-LINK-AC-001: a stored address or guardian link cannot silently subscribe', () => {
  it('refuses delayed dispatch when no purpose-specific relationship exists', async () => {
    const { service } = harness({ rows: [] });

    const dispatchable = await service.isDispatchable(
      TENANT,
      LEARNER,
      GUARDIAN,
      'guardian_messaging',
      new Date('2026-06-01T00:00:00.000Z'),
    );

    expect(dispatchable).toBe(false);
  });

  it('establishes a relationship only through the service and writes its audit row in the same transaction', async () => {
    const { service, tx } = harness();

    const row = await service.establish(TENANT, ACTOR, ALL_SCHOOLS, ESTABLISH);

    expect(row).toMatchObject({ state: 'established', version: 1 });
    expect(tx.audit_logs.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        tenant_id: TENANT,
        user_id: ACTOR,
        action: 'CREATE',
        resource_type: 'comm_recipient_relationship',
      }),
    });
  });

  it('rechecks purpose and effective interval at dispatch time', async () => {
    const { service } = harness({
      rows: [baseRow({ effective_to: new Date('2026-03-01T00:00:00.000Z') })],
    });

    expect(
      await service.isDispatchable(
        TENANT,
        LEARNER,
        GUARDIAN,
        'guardian_messaging',
        new Date('2026-02-01T00:00:00.000Z'),
      ),
    ).toBe(true);
    expect(
      await service.isDispatchable(
        TENANT,
        LEARNER,
        GUARDIAN,
        'guardian_messaging',
        new Date('2026-04-01T00:00:00.000Z'),
      ),
    ).toBe(false);
    expect(
      await service.isDispatchable(
        TENANT,
        LEARNER,
        GUARDIAN,
        'payer_notices',
        new Date('2026-02-01T00:00:00.000Z'),
      ),
    ).toBe(false);
  });

  it('stops dispatch the moment a relationship is revoked, and refuses a further change', async () => {
    const { service, rows } = harness({ rows: [baseRow()] });

    await service.change(TENANT, ACTOR, ALL_SCHOOLS, LINK_ID, {
      intent_id: nextIntent(),
      base_version: 1,
      action: 'revoke',
    });
    const later = new Date(Date.now() + 60_000);

    expect(rows[0].state).toBe('revoked');
    expect(
      await service.isDispatchable(
        TENANT,
        LEARNER,
        GUARDIAN,
        'guardian_messaging',
        later,
      ),
    ).toBe(false);
    await expect(
      service.change(TENANT, ACTOR, ALL_SCHOOLS, LINK_ID, {
        intent_id: nextIntent(),
        base_version: 2,
        action: 'dispute',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('suspends dispatch while a relationship is disputed', async () => {
    const { service } = harness({ rows: [baseRow()] });

    await service.change(TENANT, ACTOR, ALL_SCHOOLS, LINK_ID, {
      intent_id: nextIntent(),
      base_version: 1,
      action: 'dispute',
    });

    expect(
      await service.isDispatchable(
        TENANT,
        LEARNER,
        GUARDIAN,
        'guardian_messaging',
        new Date(Date.now() + 1000),
      ),
    ).toBe(false);
  });

  it('narrows the interval only inside the current one', async () => {
    const { service, rows } = harness({
      rows: [baseRow({ effective_to: new Date('2026-06-01T00:00:00.000Z') })],
    });

    await expect(
      service.change(TENANT, ACTOR, ALL_SCHOOLS, LINK_ID, {
        intent_id: nextIntent(),
        base_version: 1,
        action: 'narrow',
        effective_to: '2026-07-01T00:00:00.000Z',
      }),
    ).rejects.toThrow('RECIPIENT_LINK_NARROW_OUTSIDE_INTERVAL');

    await service.change(TENANT, ACTOR, ALL_SCHOOLS, LINK_ID, {
      intent_id: nextIntent(),
      base_version: 1,
      action: 'narrow',
      effective_to: '2026-03-01T00:00:00.000Z',
    });
    expect(rows[0].effective_to).toEqual(new Date('2026-03-01T00:00:00.000Z'));
    expect(rows[0].state).toBe('narrowed');
  });

  it('refuses a stale change by compare-and-set on version', async () => {
    const { service } = harness({ rows: [baseRow({ version: 3 })] });

    await expect(
      service.change(TENANT, ACTOR, ALL_SCHOOLS, LINK_ID, {
        intent_id: nextIntent(),
        base_version: 2,
        action: 'dispute',
      }),
    ).rejects.toThrow('RECIPIENT_LINK_VERSION_CONFLICT');
  });

  it('refuses an overlapping relationship for the same learner, person and purpose', async () => {
    const { service, comm } = harness({ rows: [baseRow()] });

    await expect(
      service.establish(TENANT, ACTOR, ALL_SCHOOLS, {
        ...ESTABLISH,
        intent_id: '9e5f6071-8293-44a5-8bb5-c6d7e8f9012b',
      }),
    ).rejects.toThrow('RECIPIENT_LINK_OVERLAP');
    expect(comm.create).not.toHaveBeenCalled();
  });

  it('refuses a learner outside the actor school scope before writing anything', async () => {
    const { service, comm } = harness({ learnerInScope: false });

    await expect(
      service.establish(
        TENANT,
        ACTOR,
        { tenantWide: false, organizationIds: ['other-school'] },
        ESTABLISH,
      ),
    ).rejects.toThrow(ForbiddenException);
    expect(comm.create).not.toHaveBeenCalled();
  });

  it('replays the same intent without a second relationship', async () => {
    const first = harness();
    const created = await first.service.establish(
      TENANT,
      ACTOR,
      ALL_SCHOOLS,
      ESTABLISH,
    );
    const replay = harness({ rows: [created] });

    const again = await replay.service.establish(
      TENANT,
      ACTOR,
      ALL_SCHOOLS,
      ESTABLISH,
    );

    expect(again).toMatchObject({ id: created.id });
    expect(replay.comm.create).not.toHaveBeenCalled();
  });
});

describe('BP-COMMS-RECIPIENT-LINK-001: transition rules and the controller', () => {
  it('refuses every change to a revoked relationship and moves disputed only forward', () => {
    expect(nextRecipientLinkState('dispute', 'revoked')).toBeNull();
    expect(nextRecipientLinkState('narrow', 'revoked')).toBeNull();
    expect(nextRecipientLinkState('dispute', 'disputed')).toBeNull();
    expect(nextRecipientLinkState('revoke', 'disputed')).toBe('revoked');
  });

  it('admits the relationship routes by the stored dispatch grant only', () => {
    const controller = RecipientLinkController.prototype;
    for (const handler of [
      controller.establish,
      controller.change,
      controller.dispatchable,
    ]) {
      // PROVISIONAL (b0101 ruling 2): the stored grant only; no role label.
      expect(Reflect.getMetadata(ROLES_KEY, handler)).toEqual([]);
      expect(Reflect.getMetadata(SCHOOL_GRANT_DOOR_KEY, handler)).toEqual(
        'communication.dispatch',
      );
    }
  });

  it('refuses a request whose school scope is missing', async () => {
    const service = { establish: jest.fn() };
    const controller = new RecipientLinkController(service as never);

    expect(() =>
      controller.establish(ESTABLISH, {
        user: { sub: ACTOR, tenant_id: TENANT },
      } as never),
    ).toThrow(ForbiddenException);
    expect(service.establish).not.toHaveBeenCalled();
  });
});
