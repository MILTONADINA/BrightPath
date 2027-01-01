/**
 * Payment Provider Tests
 *
 * All payment providers now use backendApi (axios) instead of supabase.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  MPesaProvider,
  MTNMoMoProvider,
  PaymentManager,
} from "@/lib/payments/PaymentProvider";
import * as providerModule from "@/lib/payments/PaymentProvider";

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
          checkoutRequestId: "test-checkout-id",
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

    it("keeps the payment outcome unknown without requesting a guessed status identity", async () => {
      mockGet.mockResolvedValue({
        data: {
          status: "completed",
          amount: '1000.00',
          paid_at: "2023-01-01T00:00:00Z",
        },
        status: 200,
      });

      await expect(provider.getStatus("test-transaction-id")).rejects.toMatchObject({
        name: 'VerificationError',
        code: 'PAYMENT_STATUS_NOT_AVAILABLE',
        provider: 'mpesa',
        message: 'Payment status is not available. The payment outcome is unknown; do not initiate another charge.',
      });
      expect(mockGet).not.toHaveBeenCalled();
      expect(mockPost).not.toHaveBeenCalled();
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
          transaction_id: "test-ref-id",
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

  // FR-028 R6: the bank/card provider module had no production importer and
  // its BankProvider called POST /payments/bank/initiate, a route the profile
  // disables (DISABLE-SPEC). The module is deleted; a restored export — and so
  // a restored portal caller of that route — must fail this spec.
  it("exposes no bank or card provider", () => {
    expect("CardProvider" in providerModule).toBe(false);
    expect("BankProvider" in providerModule).toBe(false);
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
        data: { checkoutRequestId: "test-id" },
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
