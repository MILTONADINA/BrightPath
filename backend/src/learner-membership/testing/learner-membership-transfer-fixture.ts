import { randomUUID } from 'crypto';
import type { LearnerMembershipWorld } from './learner-membership-world';

const stage = (decision: 'approve' | 'refuse' = 'approve') => ({
  decision,
  evidence_ref: `evidence/${randomUUID()}`,
  intent_id: randomUUID(),
});

/** Opens a transfer-out and walks it to destination_accepted. */
export async function acceptedTransferOut(
  world: LearnerMembershipWorld,
  learnerId: string,
) {
  const saga = await world.sagas.open(world.ids.tenant, world.ids.decider, {
    direction: 'out',
    learner_id: learnerId,
    counterpart_ref: 'external/destination-school',
    intent_id: randomUUID(),
  });
  await world.sagas.decide(
    world.ids.tenant,
    world.ids.decider,
    saga.id,
    'source_decision',
    stage(),
  );
  await world.sagas.decide(
    world.ids.tenant,
    world.ids.decider,
    saga.id,
    'destination_decision',
    stage(),
  );
  return saga.id;
}

/** Opens a transfer-in with an approved external source decision. */
export async function sourceApprovedTransferIn(world: LearnerMembershipWorld) {
  const saga = await world.sagas.open(world.ids.tenant, world.ids.decider, {
    direction: 'in',
    counterpart_ref: 'external/source-school',
    intent_id: randomUUID(),
  });
  await world.sagas.decide(
    world.ids.tenant,
    world.ids.decider,
    saga.id,
    'source_decision',
    stage(),
  );
  return saga.id;
}

export const transferStage = stage;

export const exportBody = (fields: string[]) => ({
  fields,
  recipient_confirmation_ref: 'confirmation/recipient/1',
  basis_ref: 'basis/consent/1',
  expires_at: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString(),
  irreversible_download_acknowledged: true,
  intent_id: randomUUID(),
});

/** One handover-side step body (effective, source_closed, destination_enrolled, destination_failed). */
export const handoverStep = (
  step:
    | 'effective'
    | 'source_closed'
    | 'destination_enrolled'
    | 'destination_failed',
) => ({
  step,
  evidence_ref: `handover/${randomUUID()}`,
  intent_id: randomUUID(),
});

/** Walks an accepted transfer-out through packet issue, effective handover and source closure. */
export async function sourceClosedTransferOut(
  world: LearnerMembershipWorld,
  learnerId: string,
) {
  const sagaId = await acceptedTransferOut(world, learnerId);
  await world.handovers.issue(
    world.ids.tenant,
    world.ids.decider,
    sagaId,
    exportBody(['full_name']),
  );
  await world.sagas.handover(
    world.ids.tenant,
    world.ids.decider,
    sagaId,
    handoverStep('effective'),
  );
  await world.sagas.handover(
    world.ids.tenant,
    world.ids.decider,
    sagaId,
    handoverStep('source_closed'),
  );
  return sagaId;
}

export const compensationBody = (
  reason_class:
    | 'destination_failed'
    | 'authority_revoked'
    | 'consent_revoked'
    | 'cancelled' = 'destination_failed',
) => ({
  reason_class,
  evidence_ref: `compensation/${randomUUID()}`,
  intent_id: randomUUID(),
});
