import { HttpException } from '@nestjs/common';
import { randomUUID } from 'crypto';
import {
  MemoryTable,
  asPrisma,
  governedMemory,
} from '../../release-control/governed/testing/governed-memory.spec-helper';
import { GovernedRecords } from '../../release-control/governed/governed-records.service';
import type { SchoolRecordAuthority } from '../../release-control/governed/governed.ports';
import { hasActiveEvidenceHold } from '../../messages/message-versions/message-retract.helper';
import { hasBlockingHold } from './files-cleanup.helper';
import { EvidenceHoldsService } from './governed-evidence-holds.service';
import type { DraftEvidenceHoldDto } from './dto/governed-evidence-holds.dto';

const TENANT = randomUUID();
const SCHOOL_A = randomUUID();
const SCHOOL_B = randomUUID();
const FILE_A = randomUUID();
const FILE_B = randomUUID();
const MESSAGE = randomUUID();
const SENDER = randomUUID();
const DRAFTER = randomUUID();
const APPROVER = randomUUID();
const scopeA = { tenantId: TENANT, organizationId: SCHOOL_A };
const scopeB = { tenantId: TENANT, organizationId: SCHOOL_B };

const authority: SchoolRecordAuthority = {
  canDraft: async (_scope, person) => person === DRAFTER,
  isNamedApprover: async (_school, _family, person) =>
    [APPROVER, DRAFTER].includes(person),
};

function setup(port: SchoolRecordAuthority | undefined = authority) {
  const tables = {
    file_objects: new MemoryTable(),
    conversation_messages: new MemoryTable(),
    profiles: new MemoryTable(),
    evidence_holds: new MemoryTable([['id']]),
  };
  tables.file_objects.rows.push(
    { id: FILE_A, tenant_id: TENANT, organization_id: SCHOOL_A },
    { id: FILE_B, tenant_id: TENANT, organization_id: SCHOOL_B },
  );
  tables.conversation_messages.rows.push({
    id: MESSAGE,
    tenant_id: TENANT,
    sender_id: SENDER,
  });
  tables.profiles.rows.push({
    id: SENDER,
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
  });
  // The row lock and database clock the publication reads.
  const db = Object.assign(
    governedMemory({ ...tables, file_cleanup_attempts: new MemoryTable() }),
    {
      $queryRaw: (strings: TemplateStringsArray, id: string) => {
        const sql = strings.join('?');
        if (sql.includes('clock_timestamp'))
          return Promise.resolve([{ at: new Date() }]);
        const locked = sql.includes('conversation_messages')
          ? tables.conversation_messages
          : tables.file_objects;
        return Promise.resolve(locked.rows.filter((row) => row.id === id));
      },
    },
  );
  const prisma = asPrisma(db);
  const service = new EvidenceHoldsService(
    prisma,
    new GovernedRecords(prisma),
    port,
  );
  return { db, prisma, service };
}

const body = (
  over: Partial<DraftEvidenceHoldDto> = {},
): DraftEvidenceHoldDto => ({
  action: 'PLACE',
  targetType: 'file_object',
  targetId: FILE_A,
  holdRef: 'case-1',
  purpose: 'inquiry',
  legalHold: false,
  ...over,
});

async function publish(
  s: ReturnType<typeof setup>,
  over: Partial<DraftEvidenceHoldDto> = {},
) {
  const draft = await s.service.draft(
    scopeA,
    DRAFTER,
    randomUUID(),
    body(over),
  );
  return s.service.publish(scopeA, APPROVER, randomUUID(), draft.id);
}

/** What the cleanup worker asks before it removes a file's bytes. */
const purgeBlocked = (s: ReturnType<typeof setup>, school = SCHOOL_A) =>
  hasBlockingHold(s.prisma, {
    id: FILE_A,
    tenant_id: TENANT,
    organization_id: school,
    state: 'EXPIRED',
    server_path: `${TENANT}/${school}/assignment_submission/${FILE_A}`,
    purpose: 'assignment_submission',
    checksum: 'c',
  });

async function code(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    return ((error as HttpException).getResponse() as { code: string }).code;
  }
  return 'NO_REFUSAL';
}

describe('J163 governed evidence holds', () => {
  it('GR-03 a replayed draft answers after the release it asked for is published', async () => {
    const s = setup();
    await publish(s);
    const intent = randomUUID();
    const release = () =>
      s.service.draft(scopeA, DRAFTER, intent, body({ action: 'RELEASE' }));
    const first = await release();
    await s.service.publish(scopeA, APPROVER, randomUUID(), first.id);
    expect((await release()).id).toBe(first.id);
  });

  it('GR-03 a replayed draft answers after its expiry has passed', async () => {
    const s = setup();
    const intent = randomUUID();
    const expiresAt = new Date(Date.now() + 60_000).toISOString();
    const draft = () =>
      s.service.draft(scopeA, DRAFTER, intent, body({ expiresAt }));
    const first = await draft();
    jest.useFakeTimers();
    jest.setSystemTime(new Date(Date.now() + 120_000));
    try {
      expect((await draft()).id).toBe(first.id);
    } finally {
      jest.useRealTimers();
    }
  });

  it('GR-07 a draft blocks nothing; a published hold makes the purge refuse', async () => {
    const s = setup();
    const draft = await s.service.draft(scopeA, DRAFTER, randomUUID(), body());
    expect(await purgeBlocked(s)).toBe(false);
    await s.service.publish(scopeA, APPROVER, randomUUID(), draft.id);
    expect(await purgeBlocked(s)).toBe(true);
    expect(await purgeBlocked(s, SCHOOL_B)).toBe(false);
  });

  it('GR-07 a published message hold makes retraction refuse', async () => {
    const s = setup();
    await publish(s, {
      targetType: 'conversation_message',
      targetId: MESSAGE,
    });
    expect(
      await hasActiveEvidenceHold(
        s.prisma,
        TENANT,
        MESSAGE,
        randomUUID(),
        new Date(),
      ),
    ).toBe(true);
  });

  it('GR-07 a published release ends a hold; a later version replaces it', async () => {
    const s = setup();
    await publish(s);
    await publish(s, { purpose: 'appeal' });
    expect(await purgeBlocked(s)).toBe(true);
    expect(s.db.evidence_holds.rows).toHaveLength(2);
    await publish(s, { action: 'RELEASE' });
    expect(await purgeBlocked(s)).toBe(false);
    expect(await code(publish(s, { action: 'RELEASE' }))).toBe(
      'EVIDENCE_HOLD_NOTHING_TO_RELEASE',
    );
  });

  it('GR-07 a legal hold is never released', async () => {
    const s = setup();
    await publish(s, { legalHold: true });
    expect(await code(publish(s, { action: 'RELEASE' }))).toBe(
      'EVIDENCE_HOLD_LEGAL_NOT_RELEASABLE',
    );
    await publish(s, { legalHold: false, purpose: 'narrower' });
    await publish(s, { action: 'RELEASE' });
    expect(await purgeBlocked(s)).toBe(true);
  });

  it('GR-AC2 the drafter cannot publish and unnamed people are refused', async () => {
    const s = setup();
    const draft = await s.service.draft(scopeA, DRAFTER, randomUUID(), body());
    const by = (person: string) =>
      code(s.service.publish(scopeA, person, randomUUID(), draft.id));
    expect(await by(DRAFTER)).toBe('GOVERNED_SELF_APPROVAL_REFUSED');
    expect(await by(randomUUID())).toBe('GOVERNED_APPROVER_NOT_NAMED');
    expect(
      await code(s.service.draft(scopeA, randomUUID(), randomUUID(), body())),
    ).toBe('GOVERNED_DRAFTER_NOT_AUTHORIZED');
    expect(await code(s.service.list(scopeA, randomUUID(), {}))).toBe(
      'GOVERNED_DRAFTER_NOT_AUTHORIZED',
    );
    expect((await s.service.list(scopeA, APPROVER, {})).items).toHaveLength(1);
    const unbound = setup(undefined);
    const service = new EvidenceHoldsService(
      unbound.prisma,
      new GovernedRecords(unbound.prisma),
    );
    expect(
      await code(service.draft(scopeA, DRAFTER, randomUUID(), body())),
    ).toBe('GOVERNED_DRAFTER_NOT_AUTHORIZED');
  });

  it('GR-AC4 another school reads nothing and writes nothing', async () => {
    const s = setup();
    const draft = await s.service.draft(scopeA, DRAFTER, randomUUID(), body());
    expect(
      await code(s.service.publish(scopeB, APPROVER, randomUUID(), draft.id)),
    ).toBe('GOVERNED_RECORD_NOT_FOUND');
    expect((await s.service.list(scopeB, APPROVER, {})).items).toEqual([]);
    const draftIn = (over: Partial<DraftEvidenceHoldDto>) =>
      code(s.service.draft(scopeA, DRAFTER, randomUUID(), body(over)));
    expect(await draftIn({ targetId: FILE_B })).toBe(
      'EVIDENCE_HOLD_TARGET_UNKNOWN',
    );
    expect(
      await code(
        s.service.draft(
          scopeB,
          DRAFTER,
          randomUUID(),
          body({
            targetType: 'conversation_message',
            targetId: MESSAGE,
          }),
        ),
      ),
    ).toBe('EVIDENCE_HOLD_TARGET_UNKNOWN');
    expect(s.db.school_record_drafts.rows).toHaveLength(1);
  });

  it('GR-07 an expiry in the past is refused', async () => {
    const s = setup();
    expect(
      await code(
        s.service.draft(
          scopeA,
          DRAFTER,
          randomUUID(),
          body({ expiresAt: '2001-01-01T00:00:00Z' }),
        ),
      ),
    ).toBe('EVIDENCE_HOLD_EXPIRY_PAST');
  });
});
