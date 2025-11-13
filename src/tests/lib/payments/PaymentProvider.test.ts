/**
 * Payment Provider Tests
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  MPesaProvider,
  MTNMoMoProvider,
  CardProvider,
  BankProvider,
  PaymentManager,
} from "@/lib/payments/PaymentProvider";

// Create shared mock functions outside the factory
const mockInvokeFn = vi.fn();
const mockSelectFn = vi.fn();
const mockOrFn = vi.fn();
const mockMaybeSingleFn = vi.fn();
const mockInsertFn = vi.fn();
const mockSingleFn = vi.fn();

// Mock Supabase client
vi.mock("@/integrations/supabase/client.ts", () => {
  return {
    supabase: {
      functions: {
        invoke: (...args: unknown[]) => mockInvokeFn(...args),
      },
      from: () => ({
        select: (...args: unknown[]) => {
          mockSelectFn(...args);
          return {
            or: (...args2: unknown[]) => {
              mockOrFn(...args2);
              return {
                maybeSingle: mockMaybeSingleFn,
                single: mockSingleFn,
              };
            },
            eq: (...args2: unknown[]) => {
              mockOrFn(...args2);
              return {
                maybeSingle: mockMaybeSingleFn,
                single: mockSingleFn,
              };
            },
            maybeSingle: mockMaybeSingleFn,
            single: mockSingleFn,
          };
        },
        insert: (...args: unknown[]) => {
          mockInsertFn(...args);
          return {
            select: (...args2: unknown[]) => {
              mockSelectFn(...args2);
              return {
                maybeSingle: mockMaybeSingleFn,
                single: mockSingleFn,
              };
            },
            maybeSingle: mockMaybeSingleFn,
            single: mockSingleFn,
          };
        },
        eq: mockOrFn,
        maybeSingle: mockMaybeSingleFn,
      }),
    },
  };
});

describe("Payment Providers", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    // Reset mocks to default behaviors
    mockInvokeFn.mockResolvedValue({ data: {}, error: null });
    mockMaybeSingleFn.mockResolvedValue({ data: null, error: null });
    mockSingleFn.mockResolvedValue({ data: null, error: null });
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
      mockInvokeFn.mockResolvedValue({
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
      expect(mockInvokeFn).toHaveBeenCalledWith(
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
      mockInvokeFn.mockResolvedValue({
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
      mockMaybeSingleFn.mockResolvedValue({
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
      mockInvokeFn.mockResolvedValue({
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

    it("should return false for unsupported currency in MTN MoMo", async () => {
      const paymentDetails = {
        invoiceId: "inv_123",
        amount: 1000,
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

    it("should initiate card payment successfully", async () => {
      mockInvokeFn.mockResolvedValue({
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
      // BankProvider uses insert().select().maybeSingle() chain
      mockMaybeSingleFn.mockResolvedValue({
        data: {
          id: "bank-123",
          payment_reference: "test-transaction-id",
          status: "pending",
        },
        error: null,
      });

      const result = await provider.initiate({
        amount: 100000,
        currency: "USD",
        reference: "INV-004",
        description: "Bank transfer payment",
        metadata: { tenant_id: "test-tenant" }, // Add required metadata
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

      mockInvokeFn.mockResolvedValue({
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

