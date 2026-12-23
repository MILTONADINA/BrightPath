/**
 * Feature 55 GR-12: what a retraction reads and locks. It runs the FR-014
 * retraction over in-memory tables, so a dropped tenant predicate or a school
 * filter on the hold changes what the test sees.
 */
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import {
  MemoryTable,
  Row,
  asPrisma,
} from '../../release-control/governed/testing/governed-memory.spec-helper';
import { retractMessage } from '../../messages/message-versions/message-retract.helper';

const TENANT = randomUUID();
const OTHER_TENANT = randomUUID();
const SCHOOL_A = randomUUID();
const SCHOOL_B = randomUUID();
const MESSAGE = randomUUID();
const CONVERSATION = randomUUID();
const SENDER = randomUUID();

/** `school` is where the sender belongs now. */
function setup(school: string, holds: Row[] = []) {
  const tables = {
    conversation_messages: new MemoryTable(),
    profiles: new MemoryTable(),
    evidence_holds: new MemoryTable(),
    message_versions: new MemoryTable(),
    conversation_participants: new MemoryTable(),
    audit_logs: new MemoryTable(),
  };
  tables.conversation_messages.rows.push({
    id: MESSAGE,
    tenant_id: TENANT,
    conversation_id: CONVERSATION,
    sender_id: SENDER,
    content: 'words',
    attachments: [],
  });
  tables.profiles.rows.push({
    id: SENDER,
    tenant_id: TENANT,
    organization_id: school,
  });
  tables.evidence_holds.rows.push(...holds);
  const locks: unknown[][] = [];
  const db = Object.assign(tables, {
    $queryRaw: (strings: TemplateStringsArray, ...values: unknown[]) => {
      locks.push([strings.join('?'), ...values]);
      return Promise.resolve([]);
    },
    $transaction: <R>(run: (tx: unknown) => Promise<R>): Promise<R> => run(db),
  });
  const retract = () =>
    retractMessage(asPrisma(db), {
      messageId: MESSAGE,
      tenantId: TENANT,
      actorId: SENDER,
      intentId: undefined,
    });
  return { db, locks, retract };
}

/** A legal hold that school A published. */
const hold = (over: Row = {}): Row => ({
  id: randomUUID(),
  tenant_id: TENANT,
  organization_id: SCHOOL_A,
  target_type: 'conversation_message',
  target_id: MESSAGE,
  legal_hold: true,
  expires_at: null,
  ...over,
});

describe('GR-12 retraction after the sender changes school', () => {
  it.each<[string, Row]>([
    ['the message', hold()],
    [
      'its conversation',
      hold({ target_type: 'conversation', target_id: CONVERSATION }),
    ],
  ])('still sees a hold on %s', async (_name, row) => {
    const s = setup(SCHOOL_B, [row]);
    const result = await s.retract();
    expect(result.evidenceHeld).toBe(true);
    expect(s.db.audit_logs.rows[0]).toMatchObject({
      changes: { evidence_held: true },
    });
  });

  it('GR-AC4 does not see a hold of another tenant', async () => {
    const s = setup(SCHOOL_B, [hold({ tenant_id: OTHER_TENANT })]);
    expect((await s.retract()).evidenceHeld).toBe(false);
  });

  it('GR-AC4 locks the message of the caller tenant only', async () => {
    const s = setup(SCHOOL_A);
    await s.retract();
    const [sql, ...values] = s.locks[0];
    expect(sql).toMatch(/AND tenant_id = \?::uuid\s+FOR UPDATE/);
    expect(values).toEqual([MESSAGE, TENANT]);
  });

  it('retries once when it loses the version race', async () => {
    const s = setup(SCHOOL_A);
    const create = s.db.message_versions.create;
    let raced = false;
    s.db.message_versions.create = (query) => {
      if (!raced && query.data?.kind === 'RETRACTION') {
        raced = true;
        return Promise.reject(
          new Prisma.PrismaClientKnownRequestError('race', {
            code: 'P2034',
            clientVersion: 'test',
          }),
        );
      }
      return create(query);
    };
    await expect(s.retract()).resolves.toMatchObject({
      replayed: false,
      version: { kind: 'RETRACTION' },
    });
    expect(raced).toBe(true);
    expect(s.locks).toHaveLength(2);
  });
});
