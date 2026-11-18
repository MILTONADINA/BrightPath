import { describe, it, expect } from 'vitest';
import { countWhere, countByPredicates, groupBy } from '@/lib/array-utils';

describe('Array Utils', () => {
  describe('countWhere', () => {
    it('counts matching items efficiently', () => {
      const items = [
        { status: 'paid', amount: 100 },
        { status: 'pending', amount: 200 },
        { status: 'paid', amount: 300 },
      ];
      
      expect(countWhere(items, item => item.status === 'paid')).toBe(2);
      expect(countWhere(items, item => item.amount > 150)).toBe(2);
    });

    it('returns 0 for no matches', () => {
      const items = [{ status: 'paid' }];
      expect(countWhere(items, item => item.status === 'cancelled')).toBe(0);
    });

    it('handles empty arrays', () => {
      expect(countWhere([], () => true)).toBe(0);
    });
  });

  describe('countByPredicates', () => {
    it('counts multiple predicates in one pass', () => {
      const invoices = [
        { status: 'paid' },
        { status: 'pending' },
        { status: 'paid' },
        { status: 'overdue' },
      ];

      const counts = countByPredicates(invoices, {
        paid: inv => inv.status === 'paid',
        pending: inv => inv.status === 'pending',
        overdue: inv => inv.status === 'overdue',
      });

      expect(counts).toEqual({ paid: 2, pending: 1, overdue: 1 });
    });

    it('handles overlapping predicates correctly', () => {
      const items = [
        { value: 10 },
        { value: 50 },
        { value: 100 },
      ];

      const counts = countByPredicates(items, {
        lessThan50: item => item.value < 50,
        greaterThan25: item => item.value > 25,
      });

      expect(counts.lessThan50).toBe(1);
      expect(counts.greaterThan25).toBe(2);
    });

    it('returns zero counts for non-matching predicates', () => {
      const items = [{ status: 'paid' }];
      const counts = countByPredicates(items, {
        pending: item => item.status === 'pending',
        cancelled: item => item.status === 'cancelled',
      });

      expect(counts).toEqual({ pending: 0, cancelled: 0 });
    });
  });

  describe('groupBy', () => {
    it('groups items by key function', () => {
      const items = [
        { category: 'a', value: 1 },
        { category: 'b', value: 2 },
        { category: 'a', value: 3 },
      ];

      const grouped = groupBy(items, item => item.category);

      expect(grouped.a).toHaveLength(2);
      expect(grouped.b).toHaveLength(1);
      expect(grouped.a[0].value).toBe(1);
      expect(grouped.a[1].value).toBe(3);
    });

    it('handles empty arrays', () => {
      const grouped = groupBy<{ key: string }, string>([], (item) => item.key);
      expect(grouped).toEqual({});
    });

    it('groups by numeric keys', () => {
      const items = [
        { age: 25, name: 'Alice' },
        { age: 30, name: 'Bob' },
        { age: 25, name: 'Charlie' },
      ];

      const grouped = groupBy(items, item => item.age);

      expect(grouped[25]).toHaveLength(2);
      expect(grouped[30]).toHaveLength(1);
    });
  });
});
