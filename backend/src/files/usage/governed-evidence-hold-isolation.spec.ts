/**
 * GR-AC4: every school predicate of the hold publication. Each case plants a
 * record that differs only in tenant (or school); removing that predicate makes
 * the case fail.
 */
import { randomUUID } from 'crypto';
import { Prisma } from '@prisma/client';
import {
  MemoryTable,
  Row,
  asPrisma,
  governedMemory,
} from '../../release-control/governed/testing/governed-memory.spec-helper';
import type { DraftRow } from '../../release-control/governed/governed.stores';
import {
  EvidenceHoldContent,
  applyEvidenceHold,
  assertHoldTarget,
} from './governed-evidence-hold-apply.helper';

const scope = { tenantId: randomUUID(), organizationId: randomUUID() };
const OTHER = randomUUID();
const ID = randomUUID();
const SENDER = randomUUID();
const own = {
  tenant_id: scope.tenantId,
  organization_id: scope.organizationId,
};

function setup() {
  const tables = {
    file_objects: new MemoryTable(),
    conversation_messages: new MemoryTable(),
    profiles: new MemoryTable(),
    file_cleanup_attempts: new MemoryTable(),
    evidence_holds: new MemoryTable(),
  };
  const db = Object.assign(governedMemory(tables), {
    $queryRaw: () => Promise.resolve([{ state: 'USABLE' }]),
  });
  const tx: Prisma.TransactionClient = asPrisma(db);
  return { db, tables, tx };
}

const target = (
  s: ReturnType<typeof setup>,
  targetType: EvidenceHoldContent['targetType'],
) => assertHoldTarget(s.tx, scope, { targetType, targetId: ID });

describe('GR-AC4 hold target', () => {
  it.each<[string, Row]>([
    ['another tenant', { ...own, tenant_id: OTHER }],
    ['another school', { ...own, organization_id: OTHER }],
  ])('refuses a file of %s', async (_name, scoped) => {
    const s = setup();
    s.tables.file_objects.rows.push({ id: ID, ...scoped });
    await expect(target(s, 'file_object')).rejects.toThrow('Nothing of this');
  });

  it.each<[string, string, Row]>([
    ['message of another tenant', OTHER, own],
    ['sender in another tenant', scope.tenantId, { ...own, tenant_id: OTHER }],
    [
      'sender in another school',
      scope.tenantId,
      { ...own, organization_id: OTHER },
    ],
  ])('refuses a %s', async (_name, messageTenant, sender) => {
    const s = setup();
    s.tables.conversation_messages.rows.push({
      id: ID,
      tenant_id: messageTenant,
      sender_id: SENDER,
    });
    s.tables.profiles.rows.push({ id: SENDER, ...sender });
    await expect(target(s, 'conversation_message')).rejects.toThrow(
      'Nothing of this',
    );
  });
});

describe('GR-AC4 hold publication queries', () => {
  const elsewhere: [string, Row][] = [
    ['another tenant', { ...own, tenant_id: OTHER }],
    ['another school', { ...own, organization_id: OTHER }],
  ];
  const draft = (action: string): DraftRow => ({
    id: randomUUID(),
    family: 'evidence_hold',
    record_key: 'k',
    version: 2,
    content: {
      action,
      targetType: 'file_object',
      targetId: ID,
      holdRef: 'case-1',
      legalHold: false,
      purpose: 'p',
      expiresAt: null,
    },
    drafted_by: randomUUID(),
    drafted_at: new Date(),
    intent_id: randomUUID(),
    publication: null,
  });

  it.each(elsewhere)(
    'ignores a cleanup claim of %s and never expires its hold',
    async (_name, scoped) => {
      const s = setup();
      s.tables.file_objects.rows.push({ id: ID, ...own });
      s.tables.file_cleanup_attempts.rows.push({
        object_id: ID,
        outcome: 'CLAIMED',
        ...scoped,
      });
      // The lineage's earlier placement, and a foreign hold under its id.
      const earlier = randomUUID();
      await s.db.school_record_drafts.create({
        data: {
          id: earlier,
          ...own,
          family: 'evidence_hold',
          record_key: 'k',
          version: 1,
          evidence_hold: {
            action: 'PLACE',
            target_type: 'file_object',
            target_id: ID,
            hold_ref: 'case-1',
            purpose: 'p',
            legal_hold: false,
            expires_at: null,
          },
        },
      });
      await s.db.school_governed_record_publications.create({
        data: { draft_id: earlier, ...own, intent_id: randomUUID() },
      });
      s.tables.evidence_holds.rows.push({
        id: earlier,
        legal_hold: false,
        expires_at: null,
        ...scoped,
      });
      await applyEvidenceHold(s.tx, scope, draft('PLACE'));
      expect(s.tables.evidence_holds.rows[0].expires_at).toBeNull();
      expect(s.tables.evidence_holds.rows).toHaveLength(2);
    },
  );
});
