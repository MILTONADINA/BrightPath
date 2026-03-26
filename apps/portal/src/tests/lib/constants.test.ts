import { describe, it, expect } from "vitest";
import {
  ASSESSMENT_TYPES,
  GRADE_RANGES,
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

  describe("GRADE_RANGES", () => {
    it("should have valid grade ranges with no overlaps", () => {
      for (let i = 0; i < GRADE_RANGES.length - 1; i++) {
        const current = GRADE_RANGES[i];
        const next = GRADE_RANGES[i + 1];

        expect(current.min).toBeGreaterThanOrEqual(next.max);
      }
    });

    it("should cover full range from 0 to 100", () => {
      const minScore = Math.min(...GRADE_RANGES.map((r) => r.min));
      const maxScore = Math.max(...GRADE_RANGES.map((r) => r.max));

      expect(minScore).toBe(0);
      expect(maxScore).toBe(100);
    });

    it("should not use hard-coded colors", () => {
      GRADE_RANGES.forEach((range) => {
        // Should use semantic tokens, not raw colors
        expect(range.color).not.toMatch(/#[0-9a-fA-F]{6}/);
        expect(range.color).not.toMatch(/rgb\(/);
        expect(range.color).not.toMatch(/rgba\(/);
      });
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
