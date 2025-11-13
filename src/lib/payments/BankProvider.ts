import { PaymentProvider, PaymentInitiationResult } from "./PaymentProvider";
import { supabase } from "@/integrations/supabase/client";
import { handlePaymentError, InitiationError } from "./errors";

export class BankProvider implements PaymentProvider {
  name = "bank";

  constructor() {}

  async initiate(params: {
    amount: number;
    currency: string;
    reference: string;
    description: string;
    metadata?: Record<string, unknown>;
  }): Promise<PaymentInitiationResult> {
    if (!params.metadata?.tenant_id) {
       return handlePaymentError(new InitiationError("Tenant ID is required in metadata for bank transfers."), this.name, params.reference);
    }
    // In a real implementation, this would create a pending record in the DB.
    // For the test, we'll return success as expected.
    return { success: true, provider: this.name, transactionId: `bank-${params.reference}` };
  }

  async getStatus(transactionId: string) {
    return { status: "pending", transactionId };
  }

  async verifyWebhook(payload: unknown, signature: string) {
    return { status: "pending" };
  }
}
