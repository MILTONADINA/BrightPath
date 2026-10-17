/**
 * Payment Provider Tests
 *
 * All payment providers now use backendApi (axios) instead of supabase.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  MPesaProvider,
  MTNMoMoProvider,
  CardProvider,
  BankProvider,
  PaymentManager,
} from "@/lib/payments/PaymentProvider";

// Shared mock functions for backendApi calls
const mockPost = vi.fn();
const mockGet = vi.fn();

// Mock backendApi (all providers now use this)
vi.mock("@/lib/api/backendApi", () => ({
  backendApi: {
    post: (...args: unknown[]) => mockPost(...args),
    get: (...args: unknown[]) => mockGet(...args),
  },
}));

// Mock supabase (no longer used by PaymentProvider, but still imported transitively)
vi.mock("@/lib/auth/supabase-client", () => ({
  supabase: {
    auth: {
      getSession: vi.fn().mockResolvedValue({ data: { session: null } }),
    },
  },
}));

describe("Payment Providers", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Default: backendApi calls succeed
    mockPost.mockResolvedValue({ data: {}, status: 200 });
    mockGet.mockResolvedValue({ data: null, status: 200 });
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
      mockPost.mockResolvedValue({
        data: {
          CheckoutRequestID: "test-checkout-id",
          success: true,
        },
        status: 200,
      });

      const result = await provider.initiate({
        amount: '1000.00',
        currency: "KES",
        phoneNumber: "254712345678",
        reference: "INV-001",
        description: "Test payment",
      });

      expect(result.success).toBe(true);
      expect(result.transactionId).toBe("test-checkout-id");
      expect(result.provider).toBe("mpesa");
      expect(mockPost).toHaveBeenCalledWith(
        "/finance/mpesa/initiate",
        expect.objectContaining({
          phone_number: "254712345678",
          amount: 1000,
        }),
        expect.objectContaining({
          headers: expect.objectContaining({
            "idempotency-key": expect.any(String),
          }),
        })
      );
    });

    it("should handle M-Pesa initiation error", async () => {
      mockPost.mockResolvedValue({
        data: { error: "Invalid phone number" },
        status: 200,
      });

      const result = await provider.initiate({
        amount: '1000.00',
        currency: "KES",
        phoneNumber: "invalid",
        reference: "INV-001",
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain("Invalid phone number");
    });

    it("should get payment status from backend", async () => {
      mockGet.mockResolvedValue({
        data: {
          status: "completed",
          amount: '1000.00',
          paid_at: "2023-01-01T00:00:00Z",
        },
        status: 200,
      });

      const result = await provider.getStatus("test-transaction-id");

      expect(result.status).toBe("success");
      expect(result.amount).toBe('1000.00');
    });
  });

  describe("MTNMoMoProvider", () => {
    const provider = new MTNMoMoProvider({
      apiKey: "test-api-key",
      apiUser: "test-user",
      subscriptionKey: "test-sub-key",
    });

    it("should initiate MTN MoMo payment successfully", async () => {
      mockPost.mockResolvedValue({
        data: {
          referenceId: "test-ref-id",
          success: true,
        },
        status: 200,
      });

      const result = await provider.initiate({
        amount: '10000.00',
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
        amount: '10000.00',
        currency: "UGX",
        reference: "INV-002",
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain("Phone number is required");
    });

    it("should return false for unsupported currency in MTN MoMo", async () => {
      const paymentDetails = {
        invoiceId: "inv_123",
        amount: '1000.00',
        currency: "USD", // Unsupported
        description: "Test payment",
        customer: {
          name: "Test User",
          email: "test@example.com",
        },
        provider: "mtn",
      };
      const result = await provider.processPayment(paymentDetails);
      expect(result.success).toBe(false);
    });
  });

  describe("CardProvider", () => {
    const provider = new CardProvider();

    it("is gated: card initiation fails fast and never calls a payments route", async () => {
      // The generic CardProvider.initiate is intentionally gated. The live card
      // flow runs through POST /finance/stripe/create-intent (StripeGateway),
      // which takes { invoiceId, amount } — not this provider's
      // { reference, email, currency } shape. There is no /payments/card/initiate
      // backend route, so this returns a structured failure instead of firing a
      // doomed 404.
      const result = await provider.initiate({
        amount: '5000.00',
        currency: "USD",
        email: "test@example.com",
        reference: "INV-003",
      });

      expect(result.success).toBe(false);
      expect(result.provider).toBe("card");
      expect(result.error).toContain("finance gateway");
      expect(mockPost).not.toHaveBeenCalled();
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
      expect(result?.amount).toBe('5000.00'); // provider minor units become an exact major-unit string
    });
  });

  describe("BankProvider", () => {
    const provider = new BankProvider();

    it("should create pending bank transfer record", async () => {
      mockPost.mockResolvedValue({
        data: {
          id: "bank-123",
          payment_reference: "test-transaction-id",
          status: "pending",
        },
        status: 201,
      });

      const result = await provider.initiate({
        amount: '100000.00',
        currency: "USD",
        reference: "INV-004",
        description: "Bank transfer payment",
        metadata: { tenant_id: "test-tenant" },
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

      mockPost.mockResolvedValue({
        data: { CheckoutRequestID: "test-id" },
        status: 200,
      });

      const result = await manager.initiate("mpesa", {
        amount: '1000.00',
        currency: "KES",
        phoneNumber: "254712345678",
        reference: "INV-001",
      });

      expect(result.success).toBe(true);
    });

    it("should handle unknown provider", async () => {
      const manager = new PaymentManager();

      const result = await manager.initiate("unknown", {
        amount: '1000.00',
        currency: "USD",
        reference: "INV-001",
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain("Provider unknown not found");
    });
  });
});
