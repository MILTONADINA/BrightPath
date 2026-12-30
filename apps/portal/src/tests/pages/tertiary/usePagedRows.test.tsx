import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { PAGE_SIZE, usePagedRows } from '@/pages/tertiary/exams-schedule/shared/usePagedRows';

// Gate [15b] react-hooks/exhaustive-deps: `rows ?? []` built a new array on
// every render, so the memoised page slice was recomputed and handed out as a
// new reference each time the read was still pending.
describe('usePagedRows', () => {
  it('keeps the same empty page reference across renders while rows are pending', () => {
    const { result, rerender } = renderHook(({ rows }) => usePagedRows<number>(rows), {
      initialProps: { rows: undefined as number[] | undefined },
    });
    const first = result.current.visible;
    rerender({ rows: undefined });
    expect(result.current.visible).toEqual([]);
    expect(result.current.visible).toBe(first);
  });

  it('pages a loaded read in fixed-size slices', () => {
    const rows = Array.from({ length: PAGE_SIZE + 3 }, (_, i) => i);
    const { result, rerender } = renderHook(({ r }) => usePagedRows<number>(r), {
      initialProps: { r: rows },
    });
    expect(result.current.visible).toEqual(rows.slice(0, PAGE_SIZE));
    const first = result.current.visible;
    rerender({ r: rows });
    expect(result.current.visible).toBe(first);
  });
});
