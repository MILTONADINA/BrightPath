/**
 * Tests for Case Transformer Utility
 */

import { describe, it, expect } from "vitest";
import {
  snakeToCamelString,
  camelToSnakeString,
  snakeToCamel,
  camelToSnake,
  fromDbFormat,
  toDbFormat,
} from "@/lib/caseTransformer";

describe("caseTransformer", () => {
  describe("snakeToCamelString", () => {
    it("converts simple snake_case to camelCase", () => {
      expect(snakeToCamelString("tenant_id")).toBe("tenantId");
      expect(snakeToCamelString("created_at")).toBe("createdAt");
      expect(snakeToCamelString("school_id")).toBe("schoolId");
    });

    it("converts multiple underscores", () => {
      expect(snakeToCamelString("academic_year_id")).toBe("academicYearId");
      expect(snakeToCamelString("class_section_id")).toBe("classSectionId");
    });

    it("handles strings without underscores", () => {
      expect(snakeToCamelString("id")).toBe("id");
      expect(snakeToCamelString("name")).toBe("name");
    });

    it("handles empty string", () => {
      expect(snakeToCamelString("")).toBe("");
    });
  });

  describe("camelToSnakeString", () => {
    it("converts simple camelCase to snake_case", () => {
      expect(camelToSnakeString("tenantId")).toBe("tenant_id");
      expect(camelToSnakeString("createdAt")).toBe("created_at");
      expect(camelToSnakeString("schoolId")).toBe("school_id");
    });

    it("converts multiple capitals", () => {
      expect(camelToSnakeString("academicYearId")).toBe("academic_year_id");
      expect(camelToSnakeString("classSectionId")).toBe("class_section_id");
    });

    it("handles strings without capitals", () => {
      expect(camelToSnakeString("id")).toBe("id");
      expect(camelToSnakeString("name")).toBe("name");
    });
  });

  describe("snakeToCamel (object)", () => {
    it("converts flat object keys", () => {
      const input = {
        tenant_id: "123",
        created_at: "2024-01-01",
        school_name: "Test School",
      };
      const expected = {
        tenantId: "123",
        createdAt: "2024-01-01",
        schoolName: "Test School",
      };
      expect(snakeToCamel(input)).toEqual(expected);
    });

    it("converts nested objects", () => {
      const input = {
        student_id: "123",
        profile_data: {
          full_name: "John Doe",
          email_address: "john@example.com",
        },
      };
      const expected = {
        studentId: "123",
        profileData: {
          fullName: "John Doe",
          emailAddress: "john@example.com",
        },
      };
      expect(snakeToCamel(input)).toEqual(expected);
    });

    it("converts arrays of objects", () => {
      const input = [
        { tenant_id: "1", school_name: "School A" },
        { tenant_id: "2", school_name: "School B" },
      ];
      const expected = [
        { tenantId: "1", schoolName: "School A" },
        { tenantId: "2", schoolName: "School B" },
      ];
      expect(snakeToCamel(input)).toEqual(expected);
    });

    it("preserves primitive values", () => {
      expect(snakeToCamel("string")).toBe("string");
      expect(snakeToCamel(123)).toBe(123);
      expect(snakeToCamel(true)).toBe(true);
      expect(snakeToCamel(null)).toBe(null);
    });

    it("preserves Date objects", () => {
      const date = new Date("2024-01-01");
      expect(snakeToCamel(date)).toBe(date);
    });
  });

  describe("camelToSnake (object)", () => {
    it("converts flat object keys", () => {
      const input = {
        tenantId: "123",
        createdAt: "2024-01-01",
        schoolName: "Test School",
      };
      const expected = {
        tenant_id: "123",
        created_at: "2024-01-01",
        school_name: "Test School",
      };
      expect(camelToSnake(input)).toEqual(expected);
    });

    it("converts nested objects", () => {
      const input = {
        studentId: "123",
        profileData: {
          fullName: "John Doe",
          emailAddress: "john@example.com",
        },
      };
      const expected = {
        student_id: "123",
        profile_data: {
          full_name: "John Doe",
          email_address: "john@example.com",
        },
      };
      expect(camelToSnake(input)).toEqual(expected);
    });
  });

  describe("fromDbFormat / toDbFormat aliases", () => {
    it("fromDbFormat is alias for snakeToCamel", () => {
      const input = { tenant_id: "123" };
      expect(fromDbFormat(input)).toEqual({ tenantId: "123" });
    });

    it("toDbFormat is alias for camelToSnake", () => {
      const input = { tenantId: "123" };
      expect(toDbFormat(input)).toEqual({ tenant_id: "123" });
    });
  });

  describe("roundtrip conversion", () => {
    it("maintains data integrity through conversion cycle", () => {
      const original = {
        tenantId: "123",
        academicYearId: "456",
        createdAt: "2024-01-01T00:00:00Z",
        metadata: {
          lastUpdatedBy: "user-789",
          isActive: true,
        },
      };

      const toSnake = camelToSnake(original);
      const backToCamel = snakeToCamel(toSnake);

      expect(backToCamel).toEqual(original);
    });
  });
});
