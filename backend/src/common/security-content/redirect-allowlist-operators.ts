import { Inject, Injectable } from '@nestjs/common';
import {
  OPERATOR_ROSTER_MARK,
  OPERATOR_ROSTER_SOURCE,
  type OperatorRosterMarkStore,
  type OperatorRosterSource,
} from '../../auth/role-grants/authority-source.ports';
import { operatorRefusal } from '../../auth/role-grants/authority-source.operator.helper';
import { holdsLivePlatformOperator } from '../../auth/role-grants/role-grant.resolver';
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
 * refuses. Reads need the live grant. The drafter is refused at publication.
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

  mayDraft(_family: PlatformRecordFamily, personId: string): Promise<boolean> {
    return this.rostered(personId, REDIRECT_DRAFT_DUTY);
  }

  mayApprove(
    _family: PlatformRecordFamily,
    personId: string,
  ): Promise<boolean> {
    return this.rostered(personId, REDIRECT_PUBLISH_DUTY);
  }

  mayRead(_family: PlatformRecordFamily, personId: string): Promise<boolean> {
    return holdsLivePlatformOperator(this.prisma, personId);
  }

  /** Asked only by the two writes, so it records the roster order. */
  private async rostered(personId: string, duty: string): Promise<boolean> {
    const refusal = await operatorRefusal(
      { roster: this.roster, marks: this.marks },
      {
        personId,
        capability: duty,
        now: new Date(),
        tx: this.prisma,
        records: true,
      },
    );
    return refusal === null;
  }
}
