import { Prisma } from '@prisma/client';
import { localePolicyDigest } from './locale-policy-intent.helper';
import type { LocalePolicyOperationId } from './locale-policy-operations.catalogue';
import { LocalePolicyRefusalException } from './locale-policy-request';

type Tx = Prisma.TransactionClient;
type Audit = Pick<Tx, 'control_plane_audit_facts'>;

export interface ControlIntent {
  actorId: string;
  operation: LocalePolicyOperationId;
  targetId: string | null;
  body: { intent_id: string };
}

interface Effect<T> {
  create: () => Promise<T>;
  read: (id: string) => Promise<T>;
}

/** Where one kind of intent is stored; the key is closed over by its owner. */
interface IntentRows {
  find: () => Promise<{ effect_digest: string; record_id: string } | null>;
  save: (made: {
    effect_digest: string;
    record_id: string;
  }) => Promise<unknown>;
}

const keyOf = (intent: ControlIntent) => ({
  actor_id: intent.actorId,
  operation: intent.operation,
  intent_id: intent.body.intent_id,
});

const answer = { effect_digest: true, record_id: true } as const;

/**
 * ZERO_OR_ONE for a platform-wide write (LC-006, LC-007): the effect runs at
 * most once per (actor, operation, intent). Must run inside the effect's
 * transaction.
 */
export async function runWithControlIntent<T extends { id: string }>(
  tx: Pick<Tx, 'locale_policy_control_intents'> & Audit,
  intent: ControlIntent,
  record: Effect<T>,
): Promise<T> {
  const key = keyOf(intent);
  return applyOnce(tx, intent, record, {
    find: () =>
      tx.locale_policy_control_intents.findFirst({
        where: key,
        select: answer,
      }),
    save: (made) =>
      tx.locale_policy_control_intents.create({ data: { ...key, ...made } }),
  });
}

/**
 * The same for a write about one tenant (LC-007): the key, the lookup and the
 * stored row all carry that tenant, so another tenant's intent is never found.
 */
export async function runWithTenantIntent<T extends { id: string }>(
  tx: Pick<Tx, 'locale_policy_jurisdiction_intents'> & Audit,
  tenantId: string,
  intent: ControlIntent,
  record: Effect<T>,
): Promise<T> {
  const key = { tenant_id: tenantId, ...keyOf(intent) };
  return applyOnce(tx, intent, record, {
    find: () =>
      tx.locale_policy_jurisdiction_intents.findFirst({
        where: key,
        select: answer,
      }),
    save: (made) =>
      tx.locale_policy_jurisdiction_intents.create({
        data: { ...key, ...made },
      }),
  });
}

/**
 * The same body replays the record it made, read back from its append-only
 * row; another body under the same intent is refused before any write.
 */
async function applyOnce<T extends { id: string }>(
  tx: Audit,
  intent: ControlIntent,
  record: Effect<T>,
  rows: IntentRows,
): Promise<T> {
  const digest = localePolicyDigest(intent.operation, intent.targetId, {
    ...intent.body,
  });
  const stored = await rows.find();
  if (stored) {
    if (stored.effect_digest !== digest)
      throw new LocalePolicyRefusalException('IDEMPOTENCY_KEY_REUSED');
    return record.read(stored.record_id);
  }
  const made = await record.create();
  // FR-004: the audit fact commits or rolls back with its effect; ids only.
  await tx.control_plane_audit_facts.create({
    data: {
      action: intent.operation,
      resource_type: 'locale_policy_record',
      resource_id: made.id,
      outcome_code: 'APPLIED',
      actor_id: intent.actorId,
    },
  });
  await rows.save({ effect_digest: digest, record_id: made.id });
  return made;
}
