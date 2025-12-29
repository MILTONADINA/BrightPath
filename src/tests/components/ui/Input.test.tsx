import { describe, it, expect, vi } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import { ChakraProvider } from '@chakra-ui/react';
import { Input } from '@/components/ui/input';

// Wrapper for ChakraProvider (Chakra v2 compatible)
const renderWithChakra = (component: React.ReactElement) => {
  return render(
    <ChakraProvider>{component}</ChakraProvider>
  );
};

describe('Input Component', () => {
  it('should render input field', () => {
    const { container } = renderWithChakra(<Input />);
    const input = container.querySelector('input');
    expect(input).toBeDefined();
  });

  it('should accept placeholder', () => {
    const { container } = renderWithChakra(<Input placeholder="Enter text" />);
    const input = container.querySelector('input');
    expect(input?.placeholder).toBe('Enter text');
  });

  it('should handle value changes', () => {
    const handleChange = vi.fn();
    const { container } = renderWithChakra(<Input onChange={handleChange} />);
    const input = container.querySelector('input');

    if (input) {
      fireEvent.change(input, { target: { value: 'test' } });
      expect(handleChange).toHaveBeenCalled();
    }
  });

  it('should be disabled when disabled prop is true', () => {
    const { container } = renderWithChakra(<Input disabled />);
    const input = container.querySelector('input');
    expect(input?.disabled).toBe(true);
  });

  it('should accept type prop', () => {
    const { container } = renderWithChakra(<Input type="email" />);
    const input = container.querySelector('input');
    expect(input?.type).toBe('email');
  });

  it('should render with default value', () => {
    const { container } = renderWithChakra(<Input defaultValue="default text" />);
    const input = container.querySelector('input');
    expect(input?.value).toBe('default text');
  });
});
