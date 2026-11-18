/**
 * Feature 83 US-83.8 / US-83.11 / FR-012: closure with an immutable
 * copy-by-copy receipt, extracted from RightsCaseFulfilmentService (god-file
 * cap) without behaviour change. A case closes only when every work item is
 * DONE or lawfully EXCEPTED; a legal-hold store appears in the receipt as a
 * lawful restriction with its basis.
 */
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  RightsStore,
  WorkItemState,
  rightsClosable,
  rightsTransitionAllowed,
} from './rights-case-policy.helper';
import {
  PrivacyActor,
  auditPrivacy,
  caseScopeWhere,
  loadScopedCase,
  staleVersion,
} from './privacy-rights-scope.helper';
import { PrivacyCloseRightsCaseDto } from './dto/privacy-rights-fulfilment.dto';
import { invalidTransition } from './rights-case-transition-helper';

type Tx = Prisma.TransactionClient;

export async function closeRightsCase(
  tx: Tx,
  actor: PrivacyActor,
  caseId: string,
  dto: PrivacyCloseRightsCaseDto,
) {
  const current = await loadScopedCase(tx, actor, caseId);
  if (current.version !== dto.expected_version) throw staleVersion();
  if (!rightsTransitionAllowed(current.status as 'DECIDED', 'CLOSED')) {
    throw invalidTransition();
  }
  const items = await tx.rights_work_items.findMany({
    where: { tenant_id: actor.tenantId, case_id: caseId },
    select: { store: true, state: true, lawful_exception_ref: true },
    orderBy: { store: 'asc' },
    take: 20,
  });
  const verdict = rightsClosable(
    items.map((i) => ({
      store: i.store as RightsStore,
      state: i.state as WorkItemState,
      lawfulExceptionRef: i.lawful_exception_ref,
    })),
  );
  if (!verdict.closable) {
    throw new DomainException(
      ErrorCode.RIGHTS_CASE_NOT_CLOSABLE,
      'Every work item must be complete or lawfully excepted before closure',
      { open_stores: verdict.openStores },
    );
  }
  const now = new Date();
  const res = await tx.rights_cases.updateMany({
    where: {
      id: caseId,
      ...caseScopeWhere(actor),
      version: current.version,
    },
    data: {
      status: 'CLOSED',
      closed_at: now,
      updated_at: now,
      version: { increment: 1 },
    },
  });
  if (res.count !== 1) throw staleVersion();
  const copies = items.map((i) => ({
    store: i.store,
    state: i.state,
    lawful_exception_ref: i.lawful_exception_ref,
  }));
  await tx.rights_receipts.create({
    data: {
      tenant_id: actor.tenantId,
      case_id: caseId,
      copies,
      notice: dto.notice,
      appeal_path: dto.appeal_path,
      closed_at: now,
      issued_by: actor.userId,
    },
  });
  await auditPrivacy(
    tx,
    actor,
    'privacy.rights_case.closed',
    'rights_case',
    caseId,
    { work_items: items.length },
  );
  return {
    case_id: caseId,
    status: 'CLOSED' as const,
    closed_at: now,
    copies,
  };
}
