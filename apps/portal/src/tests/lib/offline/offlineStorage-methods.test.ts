/**
 * Extended tests for offlineStorage.ts — IndexedDB operations
 *
 * Tests CRUD operations, batch operations, sync tracking, and clearAll
 * using fake-indexeddb (provided by vitest setup).
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

// Need to use a fresh import for each test to reset the singleton state
// Since the class is a singleton, we test against it directly
import { offlineStorage, STORES } from '@/lib/offline/offlineStorage';

describe('offlineStorage', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    // Clear all stores before each test
    try {
      await offlineStorage.clearAll();
    } catch {
      // If DB not initialized yet, that's fine
    }
  });

  describe('STORES constant', () => {
    it('exports expected store names', () => {
      expect(STORES.STUDENTS).toBe('students');
      expect(STORES.GRADES).toBe('grades');
      expect(STORES.ATTENDANCE).toBe('attendance');
      expect(STORES.INVOICES).toBe('invoices');
      expect(STORES.COURSES).toBe('courses');
      expect(STORES.CLASSES).toBe('classes');
      expect(STORES.TEACHERS).toBe('teachers');
      expect(STORES.METADATA).toBe('metadata');
    });

    it('has 8 store names', () => {
      expect(Object.keys(STORES)).toHaveLength(8);
    });
  });

  describe('init', () => {
    it('initializes without error', async () => {
      await expect(offlineStorage.init()).resolves.not.toThrow();
    });

    it('is idempotent (multiple calls do not throw)', async () => {
      await offlineStorage.init();
      await expect(offlineStorage.init()).resolves.not.toThrow();
    });
  });

  describe('set and get', () => {
    it('stores and retrieves a record', async () => {
      const student = { id: 's1', name: 'John Doe', tenant_id: 't1' };
      await offlineStorage.set(STORES.STUDENTS, student);

      const retrieved = await offlineStorage.get<typeof student>(STORES.STUDENTS, 's1');
      expect(retrieved).toBeDefined();
      expect(retrieved!.name).toBe('John Doe');
      expect(retrieved!.tenant_id).toBe('t1');
    });

    it('adds updated_at and synced metadata', async () => {
      const record = { id: 'r1', name: 'Test' };
      await offlineStorage.set(STORES.METADATA, record);

      const retrieved = await offlineStorage.get<typeof record & { updated_at: string; synced: boolean }>(STORES.METADATA, 'r1');
      expect(retrieved).toBeDefined();
      expect(retrieved!.updated_at).toBeDefined();
      expect(retrieved!.synced).toBe(false);
    });

    it('returns null for non-existent key', async () => {
      const result = await offlineStorage.get(STORES.STUDENTS, 'nonexistent');
      expect(result).toBeNull();
    });

    it('overwrites existing record with same id', async () => {
      await offlineStorage.set(STORES.GRADES, { id: 'g1', score: 80 });
      await offlineStorage.set(STORES.GRADES, { id: 'g1', score: 95 });

      const retrieved = await offlineStorage.get<{ id: string; score: number }>(STORES.GRADES, 'g1');
      expect(retrieved!.score).toBe(95);
    });
  });

  describe('getAll', () => {
    it('returns all records from a store', async () => {
      await offlineStorage.set(STORES.COURSES, { id: 'c1', name: 'Math', tenant_id: 't1' });
      await offlineStorage.set(STORES.COURSES, { id: 'c2', name: 'English', tenant_id: 't1' });

      const all = await offlineStorage.getAll(STORES.COURSES);
      expect(all).toHaveLength(2);
    });

    it('returns empty array for empty store', async () => {
      const all = await offlineStorage.getAll(STORES.ATTENDANCE);
      expect(all).toEqual([]);
    });

    it('filters by tenant_id when provided', async () => {
      await offlineStorage.set(STORES.INVOICES, { id: 'i1', amount: 100, tenant_id: 't1' });
      await offlineStorage.set(STORES.INVOICES, { id: 'i2', amount: 200, tenant_id: 't2' });

      const filtered = await offlineStorage.getAll(STORES.INVOICES, 't1');
      expect(filtered).toHaveLength(1);
      expect((filtered[0] as { id: string }).id).toBe('i1');
    });
  });

  describe('setMany', () => {
    it('stores multiple records at once', async () => {
      const records = [
        { id: 't1', name: 'Teacher A' },
        { id: 't2', name: 'Teacher B' },
        { id: 't3', name: 'Teacher C' },
      ];

      await offlineStorage.setMany(STORES.TEACHERS, records);

      const all = await offlineStorage.getAll(STORES.TEACHERS);
      expect(all).toHaveLength(3);
    });
  });

  describe('delete', () => {
    it('removes a record', async () => {
      await offlineStorage.set(STORES.CLASSES, { id: 'cl1', name: 'Class A' });
      await offlineStorage.delete(STORES.CLASSES, 'cl1');

      const result = await offlineStorage.get(STORES.CLASSES, 'cl1');
      expect(result).toBeNull();
    });

    it('does not throw when deleting non-existent key', async () => {
      await expect(offlineStorage.delete(STORES.CLASSES, 'nonexistent')).resolves.not.toThrow();
    });
  });

  describe('clear', () => {
    it('clears a specific store', async () => {
      await offlineStorage.set(STORES.STUDENTS, { id: 's1', name: 'Student' });
      await offlineStorage.set(STORES.GRADES, { id: 'g1', score: 90 });

      await offlineStorage.clear(STORES.STUDENTS);

      const students = await offlineStorage.getAll(STORES.STUDENTS);
      const grades = await offlineStorage.getAll(STORES.GRADES);
      expect(students).toHaveLength(0);
      expect(grades).toHaveLength(1); // grades unaffected
    });
  });

  describe('clearAll', () => {
    it('clears all stores', async () => {
      await offlineStorage.set(STORES.STUDENTS, { id: 's1', name: 'A' });
      await offlineStorage.set(STORES.GRADES, { id: 'g1', score: 90 });
      await offlineStorage.set(STORES.COURSES, { id: 'c1', name: 'Math' });

      await offlineStorage.clearAll();

      const students = await offlineStorage.getAll(STORES.STUDENTS);
      const grades = await offlineStorage.getAll(STORES.GRADES);
      const courses = await offlineStorage.getAll(STORES.COURSES);
      expect(students).toHaveLength(0);
      expect(grades).toHaveLength(0);
      expect(courses).toHaveLength(0);
    });
  });

  describe('getUnsynced', () => {
    it('returns unsynced records', async () => {
      await offlineStorage.set(STORES.ATTENDANCE, { id: 'a1', present: true });
      await offlineStorage.set(STORES.ATTENDANCE, { id: 'a2', present: false });

      const unsynced = await offlineStorage.getUnsynced(STORES.ATTENDANCE);
      // Both should be unsynced since set() marks synced=false
      expect(unsynced).toHaveLength(2);
    });
  });

  describe('markSynced', () => {
    it('marks records as synced', async () => {
      await offlineStorage.set(STORES.ATTENDANCE, { id: 'a1', present: true });
      await offlineStorage.set(STORES.ATTENDANCE, { id: 'a2', present: false });

      await offlineStorage.markSynced(STORES.ATTENDANCE, ['a1']);

      const unsynced = await offlineStorage.getUnsynced(STORES.ATTENDANCE);
      expect(unsynced).toHaveLength(1);
      expect((unsynced[0] as { id: string }).id).toBe('a2');
    });

    it('adds synced_at timestamp', async () => {
      await offlineStorage.set(STORES.METADATA, { id: 'm1', data: 'test' });
      await offlineStorage.markSynced(STORES.METADATA, ['m1']);

      const record = await offlineStorage.get<{ synced: boolean; synced_at: string }>(STORES.METADATA, 'm1');
      expect(record!.synced).toBe(true);
      expect(record!.synced_at).toBeDefined();
    });

    it('handles non-existent ids gracefully', async () => {
      await offlineStorage.set(STORES.STUDENTS, { id: 's1', name: 'A' });
      // Mark a non-existent id plus an existing one
      await expect(
        offlineStorage.markSynced(STORES.STUDENTS, ['nonexistent', 's1'])
      ).resolves.not.toThrow();
    });
  });
});
