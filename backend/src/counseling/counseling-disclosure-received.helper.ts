import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import { CounselingActor } from './counseling-actor';
import {
  COUNSELING_CAPABILITY,
  CounselingCapabilityService,
} from './counseling-capability.service';
import {
  ReceivedDisclosurePageDto,
  ReceivedDisclosureQueryDto,
} from './dto/disclosure.dto';
import { counselingAuditFact } from './counseling-audit-fact.helper';
import { callerCursorArgs } from '../common/keyset-pagination.helper';

/** The collaborators the recipient projection needs. */
export interface ReceivedDisclosureDeps {
  prisma: PrismaService;
  audit: AuditService;
  capability: CounselingCapabilityService;
}

/**
 * The recipient projection of authorized disclosures (FR-003). A caller sees
 * only a disclosure that was APPROVED and names them as its recipient
 * principal, in a school where they hold the receive capability, and only its
 * recorded elements. A pending or rejected disclosure adds nothing: the case
 * stays private to the recipient, as it was. A caller without the capability in
 * any school is refused before any disclosure row is read. Keyset-paginated,
 * at most 100 per page; the audit fact carries scope only, no content.
 */
export async function listReceivedDisclosures(
  deps: ReceivedDisclosureDeps,
  actor: CounselingActor,
  query: ReceivedDisclosureQueryDto,
): Promise<ReceivedDisclosurePageDto> {
  const schools = await deps.capability.organizationsWith(
    actor.tenantId,
    actor.actorId,
    COUNSELING_CAPABILITY.DISCLOSE_RECEIVE,
  );
  if (schools.length === 0) {
    deps.audit.log({
      tenantId: actor.tenantId,
      userId: actor.actorId,
      action: 'READ',
      resourceType: 'CounselingDisclosure',
      changes: counselingAuditFact({
        category: 'disclosure',
        scope: 'disclosure_denied',
        purpose: COUNSELING_CAPABILITY.DISCLOSE_RECEIVE,
        operation: 'disclosure.received',
      }),
    });
    throw new DomainException(
      ErrorCode.OPERATION_NOT_PERMITTED,
      'The counseling disclosure receive capability is required.',
    );
  }
  const rows = await deps.prisma.counseling_disclosures.findMany({
    where: {
      tenant_id: actor.tenantId,
      organization_id: { in: schools },
      recipient_principal_id: actor.actorId,
      state: 'APPROVED',
    },
    orderBy: { id: 'asc' },
    take: query.limit + 1,
    ...callerCursorArgs(query.cursor),
  });
  await deps.audit.logAwait({
    tenantId: actor.tenantId,
    userId: actor.actorId,
    action: 'READ',
    resourceType: 'CounselingDisclosure',
    changes: counselingAuditFact({
      category: 'disclosure',
      scope: 'disclosure.received.list',
      purpose: COUNSELING_CAPABILITY.DISCLOSE_RECEIVE,
    }),
  });
  const page = rows.slice(0, query.limit);
  return {
    items: page.map((row) => ({
      id: row.id,
      reason: row.reason,
      recipient: row.recipient,
      lawful_basis_code: row.lawful_basis_code,
      fields: row.fields,
      decided_at: (row.decided_at ?? row.created_at).toISOString(),
    })),
    next_cursor: rows.length > query.limit ? page[page.length - 1].id : null,
  };
}
