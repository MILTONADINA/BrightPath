/**
 * Feature 55 GR-12 with FR-013 and FR-014: an edit and a retraction of one
 * message take the message row lock first, so their interleaving cannot
 * deadlock. The fake holds row and version-key locks until commit, as
 * PostgreSQL does, and reports a wait cycle the way PostgreSQL would.
 */
import { asPrisma } from '../../release-control/governed/testing/governed-memory.spec-helper';
import { ErrorCode } from '../../common/errors/error-codes';
import { appendMessageEdit } from './message-edit.helper';
import { retractMessage } from './message-retract.helper';

const TENANT = '00000000-0000-4000-8000-000000000001';
const ORG = '00000000-0000-4000-8000-000000000a01';
const SENDER = '00000000-0000-4000-8000-000000000b01';
const OTHER = '00000000-0000-4000-8000-000000000b02';
const MSG = '00000000-0000-4000-8000-000000000c01';
const CONV = '00000000-0000-4000-8000-000000000e01';

interface Session {
  waitingFor?: Session;
  readonly done: Promise<void>;
  readonly finish: () => void;
  readonly commits: (() => void)[];
  readonly keys: string[];
}

type Version = { version_no: number; kind: string; intent_id?: string | null };

function session(): Session {
  let finish = () => {};
  const done = new Promise<void>((resolve) => (finish = resolve));
  return { done, finish, commits: [], keys: [] };
}

const turns = async () => {
  for (let i = 0; i < 20; i += 1)
    await new Promise<void>((resolve) => setImmediate(resolve));
};

/** `pause` names the read after which that transaction yields to the other. */
function database(pause: 'evidence_holds' | 'conversations') {
  const locks = new Map<string, Session>();
  const message = {
    id: MSG,
    tenant_id: TENANT,
    conversation_id: CONV,
    sender_id: SENDER,
    content: 'Original',
    attachments: [],
    is_deleted: false,
  };
  const versions: Version[] = [{ version_no: 1, kind: 'ORIGINAL' }];
  const deadlocks: string[] = [];
  const isolation: unknown[] = [];

  async function lock(own: Session, key: string): Promise<void> {
    let holder = locks.get(key);
    while (holder && holder !== own) {
      for (let next: Session | undefined = holder; next; next = next.waitingFor)
        if (next === own) {
          deadlocks.push(key);
          throw new Error('deadlock detected');
        }
      own.waitingFor = holder;
      await holder.done;
      own.waitingFor = undefined;
      holder = locks.get(key);
    }
    locks.set(key, own);
    own.keys.push(key);
  }

  function client(own: Session) {
    const writeMessage = async (data: object) => {
      await lock(own, 'row');
      own.commits.push(() => Object.assign(message, data));
      return { ...message, ...data, users: {} };
    };
    return {
      $queryRaw: async () => {
        await lock(own, 'row');
        return [];
      },
      conversation_messages: {
        findFirst: async () => ({ ...message }),
        findFirstOrThrow: async () => ({ ...message, users: {} }),
        update: ({ data }: { data: object }) => writeMessage(data),
        updateMany: async ({ data }: { data: object }) => {
          await writeMessage(data);
          return { count: 1 };
        },
      },
      conversation_participants: {
        findMany: async () => [{ user_id: SENDER }, { user_id: OTHER }],
        findFirst: async () => ({ id: 'participant' }),
      },
      conversations: {
        findFirst: async () => {
          if (pause === 'conversations') await turns();
          return { is_archived: false };
        },
      },
      profiles: { findFirst: async () => ({ organization_id: ORG }) },
      user_roles: {
        findMany: async () => [{ role: 'teacher', organization_id: ORG }],
      },
      evidence_holds: {
        findFirst: async () => {
          if (pause === 'evidence_holds') await turns();
          return null;
        },
      },
      message_versions: {
        findFirst: async ({ where }: { where: { intent_id?: string } }) =>
          [...versions]
            .filter((v) => !where.intent_id || v.intent_id === where.intent_id)
            .sort((a, b) => b.version_no - a.version_no)[0] ?? null,
        create: async ({ data }: { data: Version }) => {
          // The unique (message, version) key: a second writer waits.
          await lock(own, `version-${data.version_no}`);
          own.commits.push(() => versions.push(data));
          return { id: `v${data.version_no}`, ...data };
        },
      },
      audit_logs: { create: async () => ({}) },
    };
  }

  const prisma = asPrisma({
    $transaction: async <R>(
      run: (tx: unknown) => Promise<R>,
      options: unknown,
    ): Promise<R> => {
      isolation.push(options);
      const own = session();
      try {
        const result = await run(client(own));
        own.commits.forEach((commit) => commit());
        return result;
      } finally {
        own.keys.forEach((key) => locks.delete(key));
        own.finish();
      }
    },
  });
  return { prisma, message, versions, deadlocks, isolation };
}

const edit = {
  messageId: MSG,
  tenantId: TENANT,
  actorId: SENDER,
  body: 'Edited',
  baseVersion: 1,
  intentId: 'edit-1',
};
const retraction = {
  messageId: MSG,
  tenantId: TENANT,
  actorId: SENDER,
  intentId: 'retract-1',
};

describe('an edit and a retraction of one message, interleaved', () => {
  it('retraction first: the edit waits for the row and then finds it retracted', async () => {
    const db = database('evidence_holds');
    const retracted = retractMessage(db.prisma, retraction);
    const edited = appendMessageEdit(db.prisma, edit);
    const [first, second] = await Promise.allSettled([retracted, edited]);
    expect(db.deadlocks).toEqual([]);
    expect(first).toMatchObject({
      status: 'fulfilled',
      value: { replayed: false },
    });
    expect(second).toMatchObject({
      status: 'rejected',
      reason: { code: ErrorCode.RESOURCE_NOT_FOUND },
    });
    expect(db.versions.map((v) => v.kind)).toEqual(['ORIGINAL', 'RETRACTION']);
  });

  it('edit first: the retraction waits for the row and follows the edit', async () => {
    const db = database('conversations');
    const edited = appendMessageEdit(db.prisma, edit);
    const retracted = retractMessage(db.prisma, retraction);
    const [first, second] = await Promise.allSettled([edited, retracted]);
    expect(db.deadlocks).toEqual([]);
    expect(first.status).toBe('fulfilled');
    expect(second.status).toBe('fulfilled');
    expect(db.versions.map((v) => v.kind)).toEqual([
      'ORIGINAL',
      'EDIT',
      'RETRACTION',
    ]);
    expect(db.message).toMatchObject({ content: 'Edited', is_deleted: true });
  });

  it('both read committed, so each read after the lock sees what was committed', async () => {
    const db = database('conversations');
    await appendMessageEdit(db.prisma, edit);
    await retractMessage(db.prisma, retraction);
    expect(db.isolation).toEqual([
      { isolationLevel: 'ReadCommitted' },
      { isolationLevel: 'ReadCommitted' },
    ]);
  });
});
