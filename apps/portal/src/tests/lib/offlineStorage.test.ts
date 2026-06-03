/**
 * Offline Storage Tests
 */

import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { offlineStorage, STORES } from "@/lib/offline/offlineStorage";

describe("OfflineStorage", () => {
  beforeEach(async () => {
    // Wait for all pending microtasks from previous test to complete
    if (typeof (globalThis as { __waitForMicrotasks?: () => Promise<void> }).__waitForMicrotasks === 'function') {
      await (globalThis as { __waitForMicrotasks: () => Promise<void> }).__waitForMicrotasks();
    }

    // Directly reset the stores object to ensure clean state (do this first)
    if (typeof (globalThis as { __resetIndexedDBStores?: () => void }).__resetIndexedDBStores === 'function') {
      (globalThis as { __resetIndexedDBStores: () => void }).__resetIndexedDBStores();
    }

    // Wait for reset to complete (use setTimeout to match mock implementation)
    await new Promise(resolve => setTimeout(resolve, 10));

    // Close and reset the database connection to ensure fresh state
    // Access private properties via type assertion for test cleanup
    const storage = offlineStorage as unknown as {
      db?: IDBDatabase | null;
      initPromise?: Promise<void> | null;
      close?: () => void;
    };
    if (storage.db) {
      try {
        storage.db.close();
      } catch {
        // Ignore errors if already closed
      }
      storage.db = null;
      storage.initPromise = null;
    }

    // Wait for close to complete (use setTimeout to match mock implementation)
    await new Promise(resolve => setTimeout(resolve, 10));

    // Initialize the database
    await offlineStorage.init();
    // Wait for init to complete (use setTimeout to match mock implementation)
    await new Promise(resolve => setTimeout(resolve, 10));

    // Then clear any existing data (double-check)
    await offlineStorage.clearAll();
    // Wait for clear to complete (use setTimeout to match mock implementation)
    await new Promise(resolve => setTimeout(resolve, 10));
    await new Promise(resolve => setTimeout(resolve, 10));

    // Final reset to ensure clean state
    if (typeof (globalThis as { __resetIndexedDBStores?: () => void }).__resetIndexedDBStores === 'function') {
      (globalThis as { __resetIndexedDBStores: () => void }).__resetIndexedDBStores();
    }

    // Final wait for all operations to complete (use setTimeout to match mock implementation)
    await new Promise(resolve => setTimeout(resolve, 10));
  });

  afterEach(async () => {
    // Clear all stores after each test
    await offlineStorage.clearAll();
    // Wait for clear to complete (use setTimeout to match mock implementation)
    await new Promise(resolve => setTimeout(resolve, 10));

    // Directly reset the stores object
    if (typeof (globalThis as { __resetIndexedDBStores?: () => void }).__resetIndexedDBStores === 'function') {
      (globalThis as { __resetIndexedDBStores: () => void }).__resetIndexedDBStores();
    }

    // Wait for all operations to complete (use setTimeout to match mock implementation)
    await new Promise(resolve => setTimeout(resolve, 10));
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
      // Verify store is empty before starting
      const initialAll = await offlineStorage.getAll(STORES.STUDENTS);
      await new Promise(resolve => setTimeout(resolve, 10));
      expect(initialAll).toHaveLength(0);

      const testData = [
        { id: "test-1", name: "Student 1", tenant_id: "tenant-123" },
        { id: "test-2", name: "Student 2", tenant_id: "tenant-123" },
      ];

      await offlineStorage.setMany(STORES.STUDENTS, testData);
      // Wait for all setMany operations to complete (use setTimeout to match mock)
      await new Promise(resolve => setTimeout(resolve, 20));

      // Verify data was set
      const afterSet = await offlineStorage.getAll(STORES.STUDENTS);
      await new Promise(resolve => setTimeout(resolve, 10));
      expect(afterSet).toHaveLength(2);

      await offlineStorage.clear(STORES.STUDENTS);
      // Wait for clear operation to complete (use setTimeout to match mock)
      await new Promise(resolve => setTimeout(resolve, 20));
      const all = await offlineStorage.getAll(STORES.STUDENTS);
      await new Promise(resolve => setTimeout(resolve, 10));

      expect(all).toHaveLength(0);
    });
  });

  describe("Sync Management", () => {
    it("should mark items as unsynced by default", async () => {
      // Verify store is empty before starting
      const initialUnsynced = await offlineStorage.getUnsynced(STORES.STUDENTS);
      await new Promise(resolve => queueMicrotask(resolve));
      expect(initialUnsynced).toHaveLength(0);

      const testData = {
        id: "test-1",
        name: "Test Student",
        tenant_id: "tenant-123",
      };

      await offlineStorage.set(STORES.STUDENTS, testData);
      // Wait for set operation to complete (use setTimeout to match mock)
      await new Promise(resolve => setTimeout(resolve, 20));
      const unsynced = await offlineStorage.getUnsynced(STORES.STUDENTS);
      await new Promise(resolve => setTimeout(resolve, 10));

      expect(unsynced).toHaveLength(1);
      expect(unsynced[0]?.id).toBe("test-1");
    });

    it("should mark items as synced", async () => {
      // Verify store is empty before starting
      const initialUnsynced = await offlineStorage.getUnsynced(STORES.STUDENTS);
      await new Promise(resolve => queueMicrotask(resolve));
      expect(initialUnsynced).toHaveLength(0);

      const testData = [
        { id: "test-1", name: "Student 1", tenant_id: "tenant-123" },
        { id: "test-2", name: "Student 2", tenant_id: "tenant-123" },
      ];

      await offlineStorage.setMany(STORES.STUDENTS, testData);
      // Wait for all setMany operations to complete (use setTimeout to match mock)
      await new Promise(resolve => setTimeout(resolve, 20));

      // Verify both items are unsynced
      const beforeSync = await offlineStorage.getUnsynced(STORES.STUDENTS);
      await new Promise(resolve => setTimeout(resolve, 10));
      expect(beforeSync).toHaveLength(2);

      await offlineStorage.markSynced(STORES.STUDENTS, ["test-1"]);
      // Wait for markSynced to complete (use setTimeout to match mock)
      await new Promise(resolve => setTimeout(resolve, 20));

      const unsynced = await offlineStorage.getUnsynced(STORES.STUDENTS);
      await new Promise(resolve => setTimeout(resolve, 10));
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
      await new Promise(resolve => setTimeout(resolve, 10));
      const retrieved = await offlineStorage.get<Record<string, unknown>>(STORES.STUDENTS, "test-1");
      await new Promise(resolve => setTimeout(resolve, 10));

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
      // Verify stores are empty before starting
      const initialStudent = await offlineStorage.get(STORES.STUDENTS, "test-1");
      const initialGrade = await offlineStorage.get(STORES.GRADES, "test-1");
      await new Promise(resolve => setTimeout(resolve, 10));
      expect(initialStudent).toBeNull();
      expect(initialGrade).toBeNull();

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
      // Wait for set to complete (use setTimeout to match mock)
      await new Promise(resolve => setTimeout(resolve, 20));
      await offlineStorage.set(STORES.GRADES, gradeData);
      // Wait for set to complete (use setTimeout to match mock)
      await new Promise(resolve => setTimeout(resolve, 20));

      const student = await offlineStorage.get<Record<string, unknown>>(STORES.STUDENTS, "test-1");
      await new Promise(resolve => setTimeout(resolve, 10));
      const grade = await offlineStorage.get<Record<string, unknown>>(STORES.GRADES, "test-1");
      await new Promise(resolve => setTimeout(resolve, 10));

      expect(student).toBeDefined();
      expect(grade).toBeDefined();
      expect((student as { name?: string })?.name).toBe("Test Student");
      expect((grade as { score?: number })?.score).toBe(95);
    });
  });
});

