import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';

import { useAdvancedFilters } from '@/hooks/useAdvancedFilters';

// Pure React hook — no QueryClientProvider needed

interface Item {
  name: string;
  status: string;
  date: string;
}

const sampleData: Item[] = [
  { name: 'Alice', status: 'active', date: '2026-01-15' },
  { name: 'Bob', status: 'inactive', date: '2026-02-20' },
  { name: 'Charlie', status: 'active', date: '2026-03-10' },
];

describe('useAdvancedFilters', () => {
  it('returns all items with empty filters', () => {
    const { result } = renderHook(() =>
      useAdvancedFilters(sampleData, ['name'])
    );
    expect(result.current.filteredData).toHaveLength(3);
  });

  it('returns empty array when data is undefined', () => {
    const { result } = renderHook(() =>
      useAdvancedFilters<Item>(undefined, ['name'])
    );
    expect(result.current.filteredData).toHaveLength(0);
  });

  it('filters by search term', () => {
    const { result } = renderHook(() =>
      useAdvancedFilters(sampleData, ['name'])
    );
    act(() => {
      result.current.updateFilter('searchTerm', 'alice');
    });
    expect(result.current.filteredData).toHaveLength(1);
    expect(result.current.filteredData[0].name).toBe('Alice');
  });

  it('filters by status', () => {
    const { result } = renderHook(() =>
      useAdvancedFilters(sampleData, ['name'])
    );
    act(() => {
      result.current.updateFilter('status', ['active']);
    });
    expect(result.current.filteredData).toHaveLength(2);
  });

  it('resets filters to initial state', () => {
    const { result } = renderHook(() =>
      useAdvancedFilters(sampleData, ['name'])
    );
    act(() => {
      result.current.updateFilter('searchTerm', 'alice');
    });
    expect(result.current.filteredData).toHaveLength(1);
    act(() => {
      result.current.resetFilters();
    });
    expect(result.current.filteredData).toHaveLength(3);
  });

  it('exposes filters, updateFilter, and resetFilters', () => {
    const { result } = renderHook(() =>
      useAdvancedFilters(sampleData, ['name'])
    );
    expect(result.current).toHaveProperty('filters');
    expect(result.current).toHaveProperty('filteredData');
    expect(result.current).toHaveProperty('updateFilter');
    expect(result.current).toHaveProperty('resetFilters');
  });

  it('sorts data ascending by a field', () => {
    const { result } = renderHook(() =>
      useAdvancedFilters(sampleData, ['name'])
    );
    act(() => {
      result.current.updateFilter('sortBy', 'name');
      result.current.updateFilter('sortOrder', 'asc');
    });
    const names = result.current.filteredData.map((d) => d.name);
    expect(names).toEqual(['Alice', 'Bob', 'Charlie']);
  });

  it('sorts data descending by a field', () => {
    const { result } = renderHook(() =>
      useAdvancedFilters(sampleData, ['name'])
    );
    act(() => {
      result.current.updateFilter('sortBy', 'name');
      result.current.updateFilter('sortOrder', 'desc');
    });
    const names = result.current.filteredData.map((d) => d.name);
    expect(names).toEqual(['Charlie', 'Bob', 'Alice']);
  });
});
