import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { Input } from '@/components/ui/input';

describe('Input Component', () => {
  it('should render input field', () => {
    const { container } = render(<Input />);
    const input = container.querySelector('input');
    expect(input).toBeDefined();
  });

  it('should accept placeholder', () => {
    const { container } = render(<Input placeholder="Enter text" />);
    const input = container.querySelector('input');
    expect(input?.placeholder).toBe('Enter text');
  });

  it('should handle value changes', () => {
    const handleChange = vi.fn();
    const { container } = render(<Input onChange={handleChange} />);
    const input = container.querySelector('input');
    
    if (input) {
      input.value = 'test';
      input.dispatchEvent(new Event('change', { bubbles: true }));
      expect(handleChange).toHaveBeenCalled();
    }
  });

  it('should be disabled when disabled prop is true', () => {
    const { container } = render(<Input disabled />);
    const input = container.querySelector('input');
    expect(input?.disabled).toBe(true);
  });

  it('should accept type prop', () => {
    const { container } = render(<Input type="email" />);
    const input = container.querySelector('input');
    expect(input?.type).toBe('email');
  });

  it('should render with default value', () => {
    const { container } = render(<Input defaultValue="default text" />);
    const input = container.querySelector('input');
    expect(input?.value).toBe('default text');
  });
});
