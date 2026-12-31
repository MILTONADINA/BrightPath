import type { PlatformPaymentAttention } from './platform-payment-api.ports';

export type PlatformExitKind = 'apply' | 'return_owed';

export interface PlatformHeldExit {
  exit_id: string;
  exit: PlatformExitKind;
  invoice_id: string | null;
  reason: string;
  drafted_by: string;
  approved_by?: string | null;
  provider_return_ref?: string | null;
}

export interface PlatformExitInvoice {
  invoice_id: string;
  invoice_number: string;
  outstanding_minor: string;
}

/** What a listed payment may be given and what was decided for it. */
export interface PlatformHeldFacts {
  offer: 'apply' | 'return_only' | null;
  exit: PlatformHeldExit | null;
  invoices: PlatformExitInvoice[];
}

export type PlatformStoredExit = PlatformHeldExit & {
  payment_id: string;
  tenant_id: string;
  school_id: string;
};

/** CONTROL_PLANE: reached only behind a live platform-operator grant. */
export interface PlatformPaymentExits {
  facts(
    rows: readonly PlatformPaymentAttention[],
  ): Promise<Map<string, PlatformHeldFacts>>;
  find(exitId: string): Promise<PlatformStoredExit | null>;
  draft(
    paymentId: string,
    exit: PlatformExitKind,
    invoiceId: string | null,
    reason: string,
    actorId: string,
  ): Promise<string>;
  approve(exitId: string, actorId: string): Promise<void>;
  recordReturn(exitId: string, ref: string, actorId: string): Promise<void>;
}
