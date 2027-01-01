import { Inject, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
  type OperatorRosterMarkStore,
  type OperatorRosterSource,
} from '../../auth/role-grants/authority-source.ports';
import { operatorRefusal } from '../../auth/role-grants/authority-source.operator.helper';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  PlatformOperatorPort,
  PlatformRecordFamily,
} from './governed-record.helper';

/**
 * The roster duty of each act (PROVISIONAL, CTO default 5): the operation's own
 * catalogue id. No new grant or capability is minted.
 */
export const REDIRECT_DRAFT_DUTY = 'platform.redirect_allowlist.draft.create';
export const REDIRECT_PUBLISH_DUTY = 'platform.redirect_allowlist.publish';

/**
 * Feature 33 FR-032 (J199): drafting and publishing need the signed roster to
 * name the person for that duty AND the live platform-operator grant
 * (INV-AUTHZ-044), both read on every call. An absent or unverified roster
 * refuses. Reads need the live grant and one of the two duties (J199 ruling 2).
 * The drafter is refused at publication.
 */
@Injectable()
export class OperatorGrantPlatformOperators implements PlatformOperatorPort {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(OPERATOR_ROSTER_SOURCE)
    private readonly roster: OperatorRosterSource,
    @Inject(OPERATOR_ROSTER_MARK)
    private readonly marks: OperatorRosterMarkStore,
  ) {}

  mayDraft(
    _family: PlatformRecordFamily,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    return this.rostered(personId, REDIRECT_DRAFT_DUTY, tx);
  }

  mayApprove(
    _family: PlatformRecordFamily,
    personId: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    return this.rostered(personId, REDIRECT_PUBLISH_DUTY, tx);
  }

  /**
   * J199 ruling 2 (PROVISIONAL): a read needs the live grant AND the roster
   * naming the person for one of the two duties. It records nothing: the roster
   * must already be the recorded mark (FR-053 / FR-094).
   */
  async mayRead(
    _family: PlatformRecordFamily,
    personId: string,
  ): Promise<boolean> {
    for (const duty of [REDIRECT_DRAFT_DUTY, REDIRECT_PUBLISH_DUTY]) {
      if (await this.rosteredWithoutRecording(personId, duty)) return true;
    }
    return false;
  }

  /** The answer a write would get, recording nothing (the guard's question). */
  async previews(
    personId: string,
    duties: readonly string[],
  ): Promise<boolean> {
    for (const duty of duties) {
      if (await this.asks(personId, duty, this.prisma, false, true))
        return true;
    }
    return false;
  }

  /**
   * Asked only by the writes. Before the writing transaction it records the
   * roster order (the mark has its own transaction, which must not nest);
   * inside it, the same question is read against the recorded mark.
   */
  private rostered(
    personId: string,
    duty: string,
    tx?: Prisma.TransactionClient,
  ): Promise<boolean> {
    return this.asks(personId, duty, tx ?? this.prisma, !tx, false);
  }

  /** A read asks the same question without recording the roster order. */
  private rosteredWithoutRecording(
    personId: string,
    duty: string,
  ): Promise<boolean> {
    return this.asks(personId, duty, this.prisma, false, false);
  }

  private async asks(
    personId: string,
    duty: string,
    tx: Prisma.TransactionClient | PrismaService,
    records: boolean,
    previews: boolean,
  ): Promise<boolean> {
    const refusal = await operatorRefusal(
      { roster: this.roster, marks: this.marks },
      {
        personId,
        capability: duty,
        now: new Date(),
        tx,
        records,
        previews,
      },
    );
    return refusal === null;
  }
}
