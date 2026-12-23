/**
 * Feature 55 GR-11/GR-12: a legacy file record is a hold target of its school,
 * and a publication locks the row it names before it writes the hold.
 */
import { randomUUID } from 'crypto';
import {
  MemoryTable,
  asPrisma,
  governedMemory,
} from '../../release-control/governed/testing/governed-memory.spec-helper';
import { GovernedRecords } from '../../release-control/governed/governed-records.service';
import { EvidenceHoldsService } from './governed-evidence-holds.service';
import type { DraftEvidenceHoldDto } from './dto/governed-evidence-holds.dto';

const TENANT = randomUUID();
const SCHOOL = randomUUID();
const OTHER = randomUUID();
const TARGET = randomUUID();
const SENDER = randomUUID();
const scope = { tenantId: TENANT, organizationId: SCHOOL };

type Target = 'file_record' | 'conversation_message';

function setup(recordSchool = SCHOOL) {
  const tables = {
    file_records: new MemoryTable(),
    conversation_messages: new MemoryTable(),
    profiles: new MemoryTable(),
    evidence_holds: new MemoryTable([['id']]),
  };
  tables.file_records.rows.push({
    id: TARGET,
    tenant_id: TENANT,
    organization_id: recordSchool,
  });
  tables.conversation_messages.rows.push({
    id: TARGET,
    tenant_id: TENANT,
    sender_id: SENDER,
  });
  tables.profiles.rows.push({
    id: SENDER,
    tenant_id: TENANT,
    organization_id: SCHOOL,
  });
  const locks: { sql: string; values: unknown[] }[] = [];
  const rows = [{ id: TARGET }];
  const db = Object.assign(governedMemory(tables), {
    $queryRaw: (sql: TemplateStringsArray, ...values: unknown[]) => {
      locks.push({ sql: sql.join('?'), values });
      return Promise.resolve(rows);
    },
  });
  const prisma = asPrisma(db);
  const service = new EvidenceHoldsService(
    prisma,
    new GovernedRecords(prisma),
    {
      canDraft: () => Promise.resolve(true),
      isNamedApprover: () => Promise.resolve(true),
    },
  );
  const draft = (targetType: Target) => {
    const dto: DraftEvidenceHoldDto = {
      action: 'PLACE',
      targetType,
      targetId: TARGET,
      holdRef: 'case-1',
      purpose: 'inquiry',
      legalHold: true,
    };
    return service.draft(scope, randomUUID(), randomUUID(), dto);
  };
  const publish = (id: string) =>
    service.publish(scope, randomUUID(), randomUUID(), id);
  return { db, locks, rows, draft, publish };
}

describe('GR-11 and GR-12 hold targets', () => {
  it.each<[Target, string, unknown[]]>([
    ['file_record', 'file_records', [TARGET, TENANT, SCHOOL]],
    ['conversation_message', 'conversation_messages', [TARGET, TENANT]],
  ])('publishing a %s hold locks its row', async (type, table, values) => {
    const s = setup();
    await s.publish((await s.draft(type)).id);
    expect(s.locks[0].sql).toContain(`public.${table}`);
    expect(s.locks[0].sql).toContain('FOR UPDATE');
    expect(s.locks[0].values).toEqual(values);
    expect(s.db.evidence_holds.rows).toMatchObject([
      { target_type: type, target_id: TARGET, organization_id: SCHOOL },
    ]);
  });

  it.each<Target>(['file_record', 'conversation_message'])(
    'refuses a %s hold when the row is gone at the lock',
    async (type) => {
      const s = setup();
      const draft = await s.draft(type);
      s.rows.length = 0;
      await expect(s.publish(draft.id)).rejects.toThrow('Nothing of this');
      expect(s.db.evidence_holds.rows).toEqual([]);
    },
  );

  it('refuses a publication whose target left the school after the draft', async () => {
    const s = setup();
    const draft = await s.draft('conversation_message');
    s.db.profiles.rows[0].organization_id = OTHER;
    await expect(s.publish(draft.id)).rejects.toThrow('Nothing of this');
    expect(s.db.evidence_holds.rows).toEqual([]);
  });

  it('refuses a file record of another school', async () => {
    await expect(setup(OTHER).draft('file_record')).rejects.toThrow(
      'Nothing of this',
    );
  });
});
