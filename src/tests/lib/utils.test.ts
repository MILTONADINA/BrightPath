import { describe, it, expect } from 'vitest';
import { cn } from '@/lib/utils';

describe('Utils', () => {
  describe('cn (className merger)', () => {
    it('should merge class names correctly', () => {
      expect(cn('class1', 'class2')).toBe('class1 class2');
    });

    it('should handle conditional classes', () => {
      expect(cn('base', { conditional: true })).toContain('base');
      expect(cn('base', { conditional: true })).toContain('conditional');
      expect(cn('base', { conditional: false })).not.toContain('conditional');
    });

    it('should handle arrays', () => {
      expect(cn(['class1', 'class2'])).toContain('class1');
      expect(cn(['class1', 'class2'])).toContain('class2');
    });

    it('should deduplicate tailwind classes', () => {
      const result = cn('px-2', 'px-4');
      expect(result).toBe('px-4');
    });

    it('should handle undefined and null', () => {
      expect(cn('class1', undefined, null, 'class2')).toBe('class1 class2');
    });
  });
});
