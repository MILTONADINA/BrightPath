/**
 * Offline Storage Tests
 */

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { offlineStorage, STORES } from "@/lib/offlineStorage";

describe("OfflineStorage", () => {
  beforeEach(async () => {
    // Initialize the database
    await offlineStorage.init();
  });

  afterEach(async () => {
    // Clear all stores after each test
    await offlineStorage.clearAll();
  });

  describe("Basic Operations", () => {
    it("should set and get a value", async () => {
      const testData = {
        id: "test-1",
        name: "Test Student",
        tenant_id: "tenant-123",
      };

      await offlineStorage.set(STORES.STUDENTS, testData);
      const retrieved = await offlineStorage.get(STORES.STUDENTS, "test-1");

      expect(retrieved).toBeDefined();
      expect(retrieved?.id).toBe("test-1");
      expect(retrieved?.name).toBe("Test Student");
    });

    it("should return null for non-existent key", async () => {
      const result = await offlineStorage.get(STORES.STUDENTS, "non-existent");
      expect(result).toBeNull();
    });

    it("should set multiple values", async () => {
      const testData = [
        { id: "test-1", name: "Student 1", tenant_id: "tenant-123" },
        { id: "test-2", name: "Student 2", tenant_id: "tenant-123" },
        { id: "test-3", name: "Student 3", tenant_id: "tenant-123" },
      ];

      await offlineStorage.setMany(STORES.STUDENTS, testData);
      const all = await offlineStorage.getAll(STORES.STUDENTS);

      expect(all).toHaveLength(3);
    });

    it("should get all values for a tenant", async () => {
      const testData = [
        { id: "test-1", name: "Student 1", tenant_id: "tenant-123" },
        { id: "test-2", name: "Student 2", tenant_id: "tenant-123" },
        { id: "test-3", name: "Student 3", tenant_id: "tenant-456" },
      ];

      await offlineStorage.setMany(STORES.STUDENTS, testData);
      const tenantData = await offlineStorage.getAll(STORES.STUDENTS, "tenant-123");

      expect(tenantData).toHaveLength(2);
      expect(tenantData.every((item: unknown) => item.tenant_id === "tenant-123")).toBe(true);
    });

    it("should delete a value", async () => {
      const testData = {
        id: "test-1",
        name: "Test Student",
        tenant_id: "tenant-123",
      };

      await offlineStorage.set(STORES.STUDENTS, testData);
      await offlineStorage.delete(STORES.STUDENTS, "test-1");
      const result = await offlineStorage.get(STORES.STUDENTS, "test-1");

      expect(result).toBeNull();
    });

    it("should clear a store", async () => {
      const testData = [
        { id: "test-1", name: "Student 1", tenant_id: "tenant-123" },
        { id: "test-2", name: "Student 2", tenant_id: "tenant-123" },
      ];

      await offlineStorage.setMany(STORES.STUDENTS, testData);
      await offlineStorage.clear(STORES.STUDENTS);
      const all = await offlineStorage.getAll(STORES.STUDENTS);

      expect(all).toHaveLength(0);
    });
  });

  describe("Sync Management", () => {
    it("should mark items as unsynced by default", async () => {
      const testData = {
        id: "test-1",
        name: "Test Student",
        tenant_id: "tenant-123",
      };

      await offlineStorage.set(STORES.STUDENTS, testData);
      const unsynced = await offlineStorage.getUnsynced(STORES.STUDENTS);

      expect(unsynced).toHaveLength(1);
      expect(unsynced[0]?.id).toBe("test-1");
    });

    it("should mark items as synced", async () => {
      const testData = [
        { id: "test-1", name: "Student 1", tenant_id: "tenant-123" },
        { id: "test-2", name: "Student 2", tenant_id: "tenant-123" },
      ];

      await offlineStorage.setMany(STORES.STUDENTS, testData);
      await offlineStorage.markSynced(STORES.STUDENTS, ["test-1"]);

      const unsynced = await offlineStorage.getUnsynced(STORES.STUDENTS);
      expect(unsynced).toHaveLength(1);
      expect(unsynced[0]?.id).toBe("test-2");
    });

    it("should add metadata to stored items", async () => {
      const testData = {
        id: "test-1",
        name: "Test Student",
        tenant_id: "tenant-123",
      };

      await offlineStorage.set(STORES.STUDENTS, testData);
      const retrieved = await offlineStorage.get<Record<string, unknown>>(STORES.STUDENTS, "test-1");

      expect((retrieved as { updated_at?: unknown; synced?: boolean })?.updated_at).toBeDefined();
      expect((retrieved as { updated_at?: unknown; synced?: boolean })?.synced).toBe(false);
    });
  });

  describe("Error Handling", () => {
    it("should handle duplicate IDs gracefully", async () => {
      const testData1 = {
        id: "test-1",
        name: "Student 1",
        tenant_id: "tenant-123",
      };

      const testData2 = {
        id: "test-1",
        name: "Student 1 Updated",
        tenant_id: "tenant-123",
      };

      await offlineStorage.set(STORES.STUDENTS, testData1);
      await offlineStorage.set(STORES.STUDENTS, testData2);

      const retrieved = await offlineStorage.get<Record<string, unknown>>(STORES.STUDENTS, "test-1");
      expect((retrieved as { name?: string })?.name).toBe("Student 1 Updated");
    });

    it("should handle clearing empty store", async () => {
      await expect(offlineStorage.clear(STORES.STUDENTS)).resolves.not.toThrow();
    });

    it("should handle deleting non-existent key", async () => {
      await expect(offlineStorage.delete(STORES.STUDENTS, "non-existent")).resolves.not.toThrow();
    });
  });

  describe("Multiple Stores", () => {
    it("should keep different stores separate", async () => {
      const studentData = {
        id: "test-1",
        name: "Test Student",
        tenant_id: "tenant-123",
      };

      const gradeData = {
        id: "test-1",
        score: 95,
        tenant_id: "tenant-123",
      };

      await offlineStorage.set(STORES.STUDENTS, studentData);
      await offlineStorage.set(STORES.GRADES, gradeData);

      const student = await offlineStorage.get<Record<string, unknown>>(STORES.STUDENTS, "test-1");
      const grade = await offlineStorage.get<Record<string, unknown>>(STORES.GRADES, "test-1");

      expect((student as { name?: string })?.name).toBe("Test Student");
      expect((grade as { score?: number })?.score).toBe(95);
    });
  });
});

