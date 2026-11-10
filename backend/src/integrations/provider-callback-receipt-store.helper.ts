/**
 * Feature 55 FR-004 / FR-005 - durable receipt persistence.
 *
 * Everything here runs inside ONE transaction opened by the caller, so the
 * receipt, its reconciliation record and the atomic audit fact commit
 * together (BP-AUDIT-ATOMICITY-001) BEFORE any acknowledgement is sent. The
 * fire-and-forget AuditService.log is deliberately not used.
 *
 * Every lookup carries the full unique scope (provider operation, provider
 * account ref, environment, provider event id) and every write carries the
 * server-derived tenant_id / organization_id from the routing mapping; the
 * sender never chooses a tenant.
 */
import type { Prisma } from '@prisma/client';
import type { ProviderOperationContract } from './provider-callback-contract.helper';
import {
  acknowledgementBody,
  appendDeliveryNonce,
  decideReceipt,
  retainedResultFrom,
  type ProviderCallbackReceiptState,
} from './provider-callback-receipt.helper';
import type { ProviderCallbackVerdict } from './provider-callback-verifier.helper';

type Verified = Extract<ProviderCallbackVerdict, { ok: true }>;
type Tx = Prisma.TransactionClient;

export type ReceiptOutcome =
  | {
      kind: 'acknowledged';
      outcome: 'received' | 'duplicate' | 'conflict';
      receiptId: string;
      body: ReturnType<typeof acknowledgementBody>;
    }
  | { kind: 'replay' };

function auditFact(
  tx: Tx,
  verified: Verified,
  receiptId: string,
  action: string,
  contract: ProviderOperationContract,
) {
  return tx.audit_logs.create({
    data: {
      tenant_id: verified.route.tenantId,
      school_id: verified.route.organizationId,
      user_id: null,
      action,
      resource_type: 'provider_callback_receipt',
      resource_id: receiptId,
      // Opaque identifiers only: no body, signature, headers or IP.
      changes: {
        provider_operation: contract.providerOperation,
        contract_version: contract.contractVersion,
      },
      status: 'success',
    },
  });
}

/** Persist one verified delivery and return what to acknowledge. */
export async function persistVerifiedCallback(
  tx: Tx,
  contract: ProviderOperationContract,
  verified: Verified,
  rawBody: Buffer,
  now: Date,
): Promise<ReceiptOutcome> {
  const key = {
    provider_operation: contract.providerOperation,
    provider_account_ref: verified.route.providerAccountRef,
    environment: verified.route.environment,
    provider_event_id: verified.providerEventId,
  };
  const existing = await tx.provider_callback_receipts.findFirst({
    where: {
      ...key,
      tenant_id: verified.route.tenantId,
      organization_id: verified.route.organizationId,
    },
    select: {
      id: true,
      state: true,
      raw_body_sha256: true,
      delivery_nonces: true,
      retained_result: true,
    },
  });
  const decision = decideReceipt(
    contract,
    existing
      ? {
          rawBodySha256: existing.raw_body_sha256,
          deliveryNonces: existing.delivery_nonces,
        }
      : null,
    verified,
  );

  if (decision.kind === 'replay') return { kind: 'replay' };

  if (decision.kind === 'insert') {
    const retained = retainedResultFrom(contract, rawBody);
    const created = await tx.provider_callback_receipts.create({
      data: {
        ...key,
        tenant_id: verified.route.tenantId,
        organization_id: verified.route.organizationId,
        contract_version: contract.contractVersion,
        raw_body_sha256: verified.rawBodySha256,
        key_id: verified.keyId,
        delivery_nonces: [verified.deliveryNonceSha256],
        received_at: now,
        verified_at: now,
        // V1 binds no effect port: the event waits for reconciliation and is
        // never applied blindly (no provider callback is enabled in R1).
        state: 'RECEIVED',
        retained_result: retained,
      },
      select: { id: true },
    });
    await auditFact(
      tx,
      verified,
      created.id,
      'provider.callback.received',
      contract,
    );
    return {
      kind: 'acknowledged',
      outcome: 'received',
      receiptId: created.id,
      body: acknowledgementBody('RECEIVED', retained),
    };
  }

  const receipt = existing!;
  await tx.provider_callback_receipts.updateMany({
    where: {
      id: receipt.id,
      tenant_id: verified.route.tenantId,
      organization_id: verified.route.organizationId,
    },
    data: {
      delivery_nonces: appendDeliveryNonce(
        receipt.delivery_nonces,
        verified.deliveryNonceSha256,
      ),
      duplicate_count: { increment: 1 },
    },
  });

  if (decision.kind === 'conflict') {
    await tx.provider_callback_reconciliations.create({
      data: {
        tenant_id: verified.route.tenantId,
        organization_id: verified.route.organizationId,
        receipt_id: receipt.id,
        kind: 'CONFLICT',
        raw_body_sha256: verified.rawBodySha256,
        created_at: now,
      },
    });
    await auditFact(
      tx,
      verified,
      receipt.id,
      'provider.callback.conflict',
      contract,
    );
    return {
      kind: 'acknowledged',
      outcome: 'conflict',
      receiptId: receipt.id,
      body: acknowledgementBody(
        receipt.state as ProviderCallbackReceiptState,
        receipt.retained_result,
      ),
    };
  }

  await auditFact(
    tx,
    verified,
    receipt.id,
    'provider.callback.duplicate',
    contract,
  );
  return {
    kind: 'acknowledged',
    outcome: 'duplicate',
    receiptId: receipt.id,
    body: acknowledgementBody(
      receipt.state as ProviderCallbackReceiptState,
      receipt.retained_result,
    ),
  };
}
