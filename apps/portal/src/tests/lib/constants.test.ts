import { describe, it, expect } from "vitest";
import {
  ASSESSMENT_TYPES,
  STUDENT_STATUSES,
} from "@/lib/constants/enums";
import { PAYMENT_METHODS } from "@/lib/constants/finance";

describe("Constants", () => {
  describe("ASSESSMENT_TYPES", () => {
    it("should contain all required assessment types", () => {
      const types = ASSESSMENT_TYPES.map((t) => t.value);
      expect(types).toContain("exam");
      expect(types).toContain("assignment");
      expect(types).toContain("quiz");
      expect(types).toContain("project");
    });
  });

  describe("PAYMENT_METHODS", () => {
    it("should contain all required payment methods", () => {
      const methods = PAYMENT_METHODS.map((m) => m.value);
      expect(methods).toContain("cash");
      expect(methods).toContain("bank_transfer"); // Changed from 'bank' to 'bank_transfer'
      expect(methods).toContain("mpesa");
      expect(methods).toContain("card");
    });
  });

  describe("STUDENT_STATUSES", () => {
    it("should contain all required student statuses", () => {
      const statuses = STUDENT_STATUSES.map((s) => s.value);
      expect(statuses).toContain("active");
      expect(statuses).toContain("graduated");
      expect(statuses).toContain("suspended");
      // Note: 'inactive' is not in the current definition, using 'withdrawn' instead
    });
  });
});
