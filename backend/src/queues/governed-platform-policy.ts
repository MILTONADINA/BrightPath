/**
 * Feature 55 GR-06: the shared lifecycle of the two retention-period families.
 * Publishing writes the next version of the policy table the purge already
 * reads. No period is seeded or defaulted anywhere.
 */
import { Prisma } from '@prisma/client';
import type { PlatformOperatorAuthority } from '../release-control/governed/governed.ports';
import type { GovernedRecords } from '../release-control/governed/governed-records.service';
import { requireOperator } from '../release-control/governed/platform-record-authority';
import { refusal } from '../release-control/governed/governed.errors';
import type { DraftRow } from '../release-control/governed/governed.stores';

export abstract class GovernedPlatformPolicy {
  protected abstract readonly family: string;

  constructor(
    protected readonly records: GovernedRecords,
    protected readonly operators: PlatformOperatorAuthority,
  ) {}

  /** Writes the existing policy table inside the publishing transaction. */
  protected abstract project(
    tx: Prisma.TransactionClient,
    draft: DraftRow,
  ): Promise<void>;

  protected async draftVersion(
    actorId: string,
    intentId: string,
    recordKey: string,
    content: Prisma.InputJsonObject,
  ) {
    await requireOperator(this.operators, actorId, this.family, 'draft');
    return this.records.draft({
      scope: 'platform',
      family: this.family,
      recordKey,
      content,
      actorId,
      intentId,
    });
  }

  async publish(actorId: string, intentId: string, draftId: string) {
    await requireOperator(this.operators, actorId, this.family, 'publish');
    return this.records.publish(
      {
        scope: 'platform',
        family: this.family,
        draftId,
        actorId,
        intentId,
      },
      (tx, draft) => this.project(tx, draft),
    );
  }

  async list(actorId: string, query: { limit?: number; after?: string }) {
    if (!(await this.operators.isNamedOperator(actorId, this.family, 'draft')))
      throw refusal('GOVERNED_OPERATOR_NOT_NAMED');
    return this.records.list('platform', this.family, query);
  }
}
