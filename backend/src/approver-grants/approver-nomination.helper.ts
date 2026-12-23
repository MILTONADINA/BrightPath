import { ForbiddenException, Inject, Injectable, Logger } from '@nestjs/common';
import { REQUEST } from '@nestjs/core';
import type { Prisma } from '@prisma/client';
import { canonicalPersonId } from '../auth/canonical-ids.helper';
import type { ApproverFamily } from './approver-families';
import { databaseNow } from './approver-grants-clock.helper';
import { sameTenant } from './approver-grants-ids.helper';
import {
  nominations,
  type ApproverClient,
} from './approver-grants-read.helper';
import {
  NamedApproverService,
  type ApproverDecision,
  type NamedApproverRequest,
} from './named-approver.service';

/** A root client or the writing transaction; both read the database clock. */
export type NominationClient = ApproverClient &
  Pick<Prisma.TransactionClient, '$queryRaw'>;

export interface NominationQuery {
  tenantId: string;
  organizationId: string;
  family: ApproverFamily;
  personId: string;
}

/** The refusal a screen can act on: FR-027 asks for the invite-and-name prompt. */
export function namedApproverRefused(
  code: ApproverDecision,
  family: string,
): never {
  new Logger('NamedApprover').warn(`approval denied: ${code}`);
  throw new ForbiddenException({
    code,
    message:
      code === 'APPROVER_NOT_NAMED_YET'
        ? 'No approver named yet'
        : 'Named approver required',
    ...(code === 'APPROVER_NOT_NAMED_YET'
      ? { next_action: 'invite_and_name_approver', family }
      : {}),
  });
}

/**
 * For a caller that records which nomination it acted on. It decides nothing by
 * itself: NamedApproverService decides first (feature-30 FR-022, FR-026,
 * FR-037, no impersonation) and this only narrows that answer, because a
 * self-issued or second-factor nomination does not approve here.
 */
@Injectable()
export class ApproverNomination {
  constructor(
    private readonly approvers: NamedApproverService,
    @Inject(REQUEST) private readonly request: NamedApproverRequest,
  ) {}

  /**
   * `tx` is the writing transaction; `client` reads the grant in the same one.
   * The method names are the ones the approver family census reads (FR-029).
   */
  async schoolNamedApprover(
    client: NominationClient,
    { tenantId, organizationId, family, personId }: NominationQuery,
    tx?: Prisma.TransactionClient,
  ) {
    const refused = (code: ApproverDecision) => ({ code, grant: null });
    // The service takes the tenant from the request; the caller's must be it.
    if (!sameTenant(tenantId, this.request.user?.tenant_id))
      return refused('APPROVER_NOT_NAMED');
    const code = await this.approvers.decision(
      organizationId,
      family,
      personId,
      tx,
    );
    if (code !== 'NAMED_APPROVER') return refused(code);
    const at = await databaseNow(client);
    if (!at) return refused('APPROVER_NOT_NAMED');
    const usable = (
      await nominations(client, { tenantId, organizationId, family, at })
    ).filter(
      (row) =>
        row.granted_by !== row.principal_id && row.mfa_condition === 'NONE',
    );
    const grant = usable.find(
      (row) => row.principal_id === canonicalPersonId(personId),
    );
    if (grant) return { code, grant };
    return refused(
      usable.length === 0 ? 'APPROVER_NOT_NAMED_YET' : 'APPROVER_NOT_NAMED',
    );
  }

  async requireSchoolNamedApprover(
    client: NominationClient,
    query: NominationQuery,
    tx?: Prisma.TransactionClient,
  ) {
    const { code, grant } = await this.schoolNamedApprover(client, query, tx);
    if (!grant) namedApproverRefused(code, query.family);
    return grant;
  }
}
