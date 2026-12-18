import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { SearchInput } from '@/components/shared/SearchInput';

describe('SearchInput', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows the current value with the default "Search..." placeholder and no clear button when empty', () => {
    render(<SearchInput value="" onChange={vi.fn()} />);
    expect(screen.getByPlaceholderText('Search...')).toHaveValue('');
    expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull();
  });

  it('debounces typing and reports only the final text after debounceMs', () => {
    const onChange = vi.fn();
    render(<SearchInput value="" onChange={onChange} debounceMs={300} placeholder="Find student" />);
    act(() => { vi.advanceTimersByTime(300); });
    onChange.mockClear();
    const input = screen.getByPlaceholderText('Find student');
    fireEvent.change(input, { target: { value: 'Am' } });
    act(() => { vi.advanceTimersByTime(200); });
    fireEvent.change(input, { target: { value: 'Amina' } });
    act(() => { vi.advanceTimersByTime(299); });
    expect(onChange).not.toHaveBeenCalled();
    act(() => { vi.advanceTimersByTime(1); });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('Amina');
  });

  it('Clear search empties the box and reports "" immediately', () => {
    const onChange = vi.fn();
    render(<SearchInput value="Kamau" onChange={onChange} />);
    expect(screen.getByPlaceholderText('Search...')).toHaveValue('Kamau');
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(onChange).toHaveBeenCalledWith('');
    expect(screen.getByPlaceholderText('Search...')).toHaveValue('');
  });

  it('follows a new value from the parent', () => {
    const { rerender } = render(<SearchInput value="a" onChange={vi.fn()} />);
    rerender(<SearchInput value="b" onChange={vi.fn()} />);
    expect(screen.getByPlaceholderText('Search...')).toHaveValue('b');
  });
});
