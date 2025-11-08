/**
 * Payment Provider Tests
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  MPesaProvider,
  MTNMoMoProvider,
  AirtelMoneyProvider,
  CardProvider,
  BankProvider,
  PaymentManager,
} from "@/lib/payments/PaymentProvider";

// Mock Supabase client
const mockSupabaseFunctions = {
  invoke: vi.fn(),
};

const mockSupabaseFrom = vi.fn().mockReturnValue({
  select: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(),
  or: vi.fn().mockReturnThis(),
  maybeSingle: vi.fn(),
  insert: vi.fn().mockReturnThis(),
  single: vi.fn(),
});

vi.mock("@/integrations/supabase/client.ts", () => ({
  supabase: {
    functions: mockSupabaseFunctions,
    from: mockSupabaseFrom,
  },
}));

describe("Payment Providers", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("MPesaProvider", () => {
    const provider = new MPesaProvider({
      consumerKey: "test_key",
      consumerSecret: "test_secret",
      shortcode: "123456",
      passkey: "test_passkey",
      isSandbox: true,
    });

    it("should initiate M-Pesa payment successfully", async () => {
      mockSupabaseFunctions.invoke.mockResolvedValue({
        data: {
          CheckoutRequestID: "test-checkout-id",
          success: true,
        },
        error: null,
      });

      const result = await provider.initiate({
        amount: 1000,
        currency: "KES",
        phoneNumber: "254712345678",
        reference: "INV-001",
        description: "Test payment",
      });

      expect(result.success).toBe(true);
      expect(result.transactionId).toBe("test-checkout-id");
      expect(result.provider).toBe("mpesa");
      expect(mockSupabaseFunctions.invoke).toHaveBeenCalledWith(
        "initiate-mpesa-payment",
        expect.objectContaining({
          body: expect.objectContaining({
            phone_number: "254712345678",
            amount: 1000,
          }),
        })
      );
    });

    it("should handle M-Pesa initiation error", async () => {
      mockSupabaseFunctions.invoke.mockResolvedValue({
        data: null,
        error: { message: "Invalid phone number" },
      });

      const result = await provider.initiate({
        amount: 1000,
        currency: "KES",
        phoneNumber: "invalid",
        reference: "INV-001",
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain("Invalid phone number");
    });

    it("should get payment status from database", async () => {
      mockSupabaseFrom().maybeSingle.mockResolvedValue({
        data: {
          status: "completed",
          amount: 1000,
          paid_at: "2023-01-01T00:00:00Z",
        },
        error: null,
      });

      const result = await provider.getStatus("test-transaction-id");

      expect(result.status).toBe("success");
      expect(result.amount).toBe(1000);
    });
  });

  describe("MTNMoMoProvider", () => {
    const provider = new MTNMoMoProvider({
      apiKey: "test-api-key",
      apiUser: "test-user",
      subscriptionKey: "test-sub-key",
    });

    it("should initiate MTN MoMo payment successfully", async () => {
      mockSupabaseFunctions.invoke.mockResolvedValue({
        data: {
          referenceId: "test-ref-id",
          success: true,
        },
        error: null,
      });

      const result = await provider.initiate({
        amount: 10000,
        currency: "UGX",
        phoneNumber: "256712345678",
        reference: "INV-002",
      });

      expect(result.success).toBe(true);
      expect(result.transactionId).toBe("test-ref-id");
      expect(result.provider).toBe("mtn_momo");
    });

    it("should require phone number", async () => {
      const result = await provider.initiate({
        amount: 10000,
        currency: "UGX",
        reference: "INV-002",
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain("Phone number is required");
    });
  });

  describe("CardProvider", () => {
    const provider = new CardProvider();

    it("should initiate card payment successfully", async () => {
      mockSupabaseFunctions.invoke.mockResolvedValue({
        data: {
          paymentIntentId: "pi_test123",
          clientSecret: "pi_test123_secret",
          success: true,
        },
        error: null,
      });

      const result = await provider.initiate({
        amount: 5000,
        currency: "USD",
        email: "test@example.com",
        reference: "INV-003",
      });

      expect(result.success).toBe(true);
      expect(result.transactionId).toBe("pi_test123");
      expect(result.checkoutUrl).toBe("pi_test123_secret");
    });

    it("should verify Stripe webhook", async () => {
      const payload = {
        type: "payment_intent.succeeded",
        data: {
          object: {
            id: "pi_test123",
            amount: 500000,
            currency: "usd",
            status: "succeeded",
            metadata: {
              invoice_number: "INV-003",
            },
          },
        },
      };

      const result = await provider.verifyWebhook(payload, "test-signature");

      expect(result).not.toBeNull();
      expect(result?.status).toBe("success");
      expect(result?.amount).toBe(5000); // Stripe uses cents
    });
  });

  describe("BankProvider", () => {
    const provider = new BankProvider();

    it("should create pending bank transfer record", async () => {
      mockSupabaseFrom().select.mockReturnThis();
      mockSupabaseFrom().maybeSingle.mockResolvedValue({
        data: {
          id: "bank-123",
          status: "pending",
        },
        error: null,
      });

      const result = await provider.initiate({
        amount: 100000,
        currency: "USD",
        reference: "INV-004",
        description: "Bank transfer payment",
      });

      expect(result.success).toBe(true);
      expect(result.provider).toBe("bank");
    });
  });

  describe("PaymentManager", () => {
    it("should register and route to correct provider", async () => {
      const manager = new PaymentManager();
      const mockProvider = new MPesaProvider({
        consumerKey: "test",
        consumerSecret: "test",
        shortcode: "123",
        passkey: "test",
      });

      manager.registerProvider(mockProvider);

      mockSupabaseFunctions.invoke.mockResolvedValue({
        data: { CheckoutRequestID: "test-id" },
        error: null,
      });

      const result = await manager.initiate("mpesa", {
        amount: 1000,
        currency: "KES",
        phoneNumber: "254712345678",
        reference: "INV-001",
      });

      expect(result.success).toBe(true);
    });

    it("should handle unknown provider", async () => {
      const manager = new PaymentManager();

      const result = await manager.initiate("unknown", {
        amount: 1000,
        currency: "USD",
        reference: "INV-001",
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain("Provider unknown not found");
    });
  });
});

