import type { Prisma, lms_governance_versions } from '@prisma/client';
import type {
  GovernanceActor,
  GovernanceCommand,
} from './lms-governance.contract';

/** A stored version with the values its typed entry rows hold. */
export type GovernanceVersion = Omit<lms_governance_versions, 'entry_count'> & {
  values: Prisma.JsonValue;
};
export type GovernanceAppend = Omit<
  Prisma.lms_governance_versionsUncheckedCreateInput,
  'entry_count'
> & { values: Prisma.InputJsonObject };
export const LMS_GOVERNANCE_STORE = Symbol('LMS_GOVERNANCE_STORE');

export interface GovernanceStore {
  current(
    actor: GovernanceActor,
    family: string,
  ): Promise<GovernanceVersion | null>;
  findIntent(
    actor: GovernanceActor,
    intentId: string,
  ): Promise<GovernanceVersion | null>;
  append(
    actor: GovernanceActor,
    command: GovernanceCommand,
    data: GovernanceAppend,
    /** Rechecks authority on the append's own transaction; it throws to refuse. */
    revalidate: (transaction: Prisma.TransactionClient) => Promise<void>,
  ): Promise<GovernanceVersion>;
}

export function sameIntent(
  row: GovernanceVersion,
  actor: GovernanceActor,
  command: GovernanceCommand,
): boolean {
  return (
    row.family === command.family &&
    row.actor_id === actor.personId &&
    row.source_ref === command.sourceRef &&
    row.reason === command.reason &&
    row.version_no === command.baseVersion + 1
  );
}
