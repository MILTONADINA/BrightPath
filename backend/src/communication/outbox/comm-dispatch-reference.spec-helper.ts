import { Test } from '@nestjs/testing';
import { PrismaService } from '../../prisma/prisma.service';
import { CommDispatchAcceptService } from './comm-dispatch-accept.service';
import { reviewedDispatchDigest } from './comm-dispatch-digest.helper';
import { CommDispatchLiveAuthority } from './comm-dispatch-live-authority';
import {
  COMM_CAPABILITY_GRANTS,
  type CommCapabilityGrantSource,
} from './comm-capability-grants';
import {
  COMM_SMS_OUTBOX_ADAPTER,
  CommOutboxWorkerService,
} from './comm-outbox-worker.service';
import type { SmsProviderAdapter } from '../sms/sms-provider-adapter';
import {
  ACTOR,
  TENANT,
  SCHOOL,
  LINK_A,
  LINK_B,
  USER_A,
  USER_B,
  buildFake,
  type Row,
} from './comm-outbox-fake.spec-helper';

/** The audience's drafter and the message's author; ACTOR dispatches. */
export const AUTHOR = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeef1';
export const MESSAGE_REF = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
export const AUDIENCE_REF = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeef';
export const CONVERSATION_REF = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeef0';
export const REQUEST = {
  message_ref: MESSAGE_REF,
  audience_ref: AUDIENCE_REF,
  channels: ['sms'] as ['sms'],
  reviewed_digest: reviewedDispatchDigest(
    MESSAGE_REF,
    AUDIENCE_REF,
    'Meeting tomorrow',
  ),
  intent_id: 'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
};

function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([k, v]) => {
    if (v === undefined) return true;
    if (k === 'OR') return (v as Row[]).some((w) => matches(row, w));
    if (v && typeof v === 'object' && !(v instanceof Date)) {
      const op = v as Row;
      if ('in' in op) return (op.in as unknown[]).includes(row[k]);
      if ('path' in op)
        return (row[k] as Row)?.[(op.path as string[])[0]] === op.equals;
      if ('gt' in op) return (row[k] as Date) > (op.gt as Date);
      if ('lte' in op) return (row[k] as Date) <= (op.lte as Date);
    }
    return row[k] === v;
  });
}

export async function referenceFixture() {
  const fake = buildFake();
  const definitions: Row[] = [
    {
      id: AUDIENCE_REF,
      tenant_id: TENANT,
      organization_id: SCHOOL,
      sender_principal_id: AUTHOR,
      conversation_id: CONVERSATION_REF,
      purpose: 'guardian_messaging',
      locale: 'en',
      // A published version: the person who published is not the sender.
      published_by: 'school-named-publisher',
    },
  ];
  const sources: Row[] = [
    {
      id: MESSAGE_REF,
      tenant_id: TENANT,
      sender_id: AUTHOR,
      conversation_id: CONVERSATION_REF,
      is_deleted: false,
      content: 'Meeting tomorrow',
    },
  ];
  const members: Row[] = [LINK_A, LINK_B].map((id) => ({
    audience_id: AUDIENCE_REF,
    tenant_id: TENANT,
    organization_id: SCHOOL,
    recipient_relationship_id: id,
  }));
  const participants: Row[] = [AUTHOR, USER_A, USER_B, ACTOR].map((id) => ({
    id,
    tenant_id: TENANT,
    conversation_id: CONVERSATION_REF,
    user_id: id,
    left_at: null,
  }));
  const messages: Row[] = [];
  const operations: Row[] = [];
  const restrictions: Row[] = [];
  const steps: Row[] = [];
  const tick = () => new Promise<void>((resolve) => setImmediate(resolve));
  const table = (rows: Row[]) => ({
    findFirst: jest.fn(async ({ where }: { where: Row }) => {
      await tick();
      return rows.find((r) => matches(r, where)) ?? null;
    }),
    findMany: jest.fn(
      async ({ where, take }: { where: Row; take?: number }) => {
        await tick();
        return rows.filter((r) => matches(r, where)).slice(0, take);
      },
    ),
    create: jest.fn(async ({ data }: { data: Row }) => {
      await tick();
      if (rows === fake.audit && fake.failNext.audit)
        throw new Error('audit write refused');
      rows.push(rows === messages ? { state: 'accepted', ...data } : data);
      return data;
    }),
    createMany: jest.fn(async ({ data }: { data: Row[] }) => {
      await tick();
      rows.push(...data);
      return { count: data.length };
    }),
    updateMany: jest.fn(async ({ where, data }: { where: Row; data: Row }) => {
      await tick();
      const selected = rows.filter((r) => matches(r, where));
      for (const r of selected)
        for (const [k, v] of Object.entries(data)) {
          if (v === undefined) continue;
          r[k] =
            v && typeof v === 'object' && 'increment' in v
              ? Number(r[k] ?? 0) + Number(v.increment)
              : v;
        }
      return { count: selected.length };
    }),
  });
  Object.assign(fake.prisma, {
    comm_dispatch_audiences: table(definitions),
    comm_dispatch_audience_members: table(members),
    conversation_messages: table(sources),
    conversation_participants: table(participants),
    communication_language_activations: table([
      { id: 'language', tenant_id: TENANT, language_code: 'en' },
    ]),
    comm_moderation_restrictions: table(restrictions),
    comm_moderation_steps: table(steps),
    comm_messages: {
      ...table(messages),
      findFirst: jest.fn(async ({ where }: { where: Row }) => {
        await tick();
        const found = messages.find((r) => matches(r, where));
        return found
          ? {
              ...found,
              recipient_operations: operations.filter(
                (o) => o.message_id === found.id,
              ),
            }
          : null;
      }),
    },
    comm_recipient_operations: table(operations),
    audit_logs: table(fake.audit),
  });
  const original = fake.prisma.$transaction as (
    fn: (tx: unknown) => Promise<unknown>,
  ) => Promise<unknown>;
  if (typeof original !== 'function')
    throw new Error('Missing fixture transaction');
  const intentLocks = new Map<string, Promise<void>>();
  fake.prisma.$transaction = jest.fn(
    async (fn: (tx: unknown) => Promise<unknown>) => {
      let release: () => void = () => undefined;
      let heldKey: string | undefined;
      let heldTail: Promise<void> | undefined;
      const durable = [
        fake.outbox,
        fake.audit,
        fake.acceptances,
        messages,
        operations,
      ];
      let before = structuredClone(durable);
      try {
        return await original(async (client) => {
          const tx = client as Record<string, unknown>;
          const raw = tx.$queryRaw as (arg: unknown) => Promise<unknown>;
          return fn({
            ...tx,
            $queryRaw: async (arg: { sql?: string; values?: unknown[] }) => {
              if (arg.sql?.includes('pg_advisory_xact_lock') && !heldKey) {
                const key = String(arg.values?.[0]);
                const previous = intentLocks.get(key) ?? Promise.resolve();
                heldTail = new Promise<void>((resolve) => {
                  release = resolve;
                });
                intentLocks.set(key, heldTail);
                heldKey = key;
                await previous;
                // Snapshot only after acquiring the actual intent lock. A failed
                // replay must not roll back another transaction's committed rows.
                before = structuredClone(durable);
              }
              return raw(arg);
            },
          });
        });
      } catch (error) {
        durable.forEach((rows, i) => rows.splice(0, rows.length, ...before[i]));
        throw error;
      } finally {
        release();
        if (heldKey && intentLocks.get(heldKey) === heldTail)
          intentLocks.delete(heldKey);
      }
    },
  );
  const authority = { allowed: true };
  const grants: CommCapabilityGrantSource = {
    isGranted: (r) =>
      Promise.resolve(authority.allowed && r.organizationId === SCHOOL),
  };
  const moduleRef = await Test.createTestingModule({
    providers: [
      CommDispatchAcceptService,
      // The live re-read follows the same switch as the grant source here; the
      // real reader is exercised by the route specs.
      {
        provide: CommDispatchLiveAuthority,
        useValue: {
          require: () =>
            authority.allowed
              ? Promise.resolve()
              : Promise.reject(new Error('This operation is not permitted.')),
        },
      },
      { provide: PrismaService, useValue: fake.prisma },
      { provide: COMM_CAPABILITY_GRANTS, useValue: grants },
    ],
  }).compile();
  const service = moduleRef.get(CommDispatchAcceptService);
  const worker = async (adapter: SmsProviderAdapter) => {
    const module = await Test.createTestingModule({
      providers: [
        CommOutboxWorkerService,
        { provide: PrismaService, useValue: fake.prisma },
        { provide: COMM_CAPABILITY_GRANTS, useValue: grants },
        {
          provide: COMM_SMS_OUTBOX_ADAPTER,
          useValue: {
            current: () => adapter,
            accountRef: () => 'sandbox-account',
          },
        },
      ],
    }).compile();
    return module.get(CommOutboxWorkerService);
  };
  return {
    ...fake,
    db: moduleRef.get(PrismaService),
    definitions,
    sources,
    members,
    participants,
    messages,
    operations,
    restrictions,
    steps,
    authority,
    service,
    worker,
  };
}
