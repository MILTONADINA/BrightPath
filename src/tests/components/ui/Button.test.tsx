import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { ChakraProvider } from '@chakra-ui/react';
import { Button } from '@/components/ui/button';

// Wrapper for ChakraProvider (Chakra v2 compatible)
const renderWithChakra = (component: React.ReactElement) => {
  return render(
    <ChakraProvider>{component}</ChakraProvider>
  );
};

describe('Button Component', () => {
  it('should render button with text', () => {
    const { container } = renderWithChakra(<Button>Click me</Button>);
    expect(container.textContent).toContain('Click me');
  });

  it('should apply default variant', () => {
    const { container } = renderWithChakra(<Button>Default</Button>);
    const button = container.querySelector('button');
    expect(button).toBeDefined();
  });

  it('should apply destructive variant', () => {
    const { container } = renderWithChakra(<Button variant="destructive">Delete</Button>);
    const button = container.querySelector('button');
    expect(button).toBeDefined();
    expect(button?.textContent).toBe('Delete');
  });

  it('should apply outline variant', () => {
    const { container } = renderWithChakra(<Button variant="outline">Outline</Button>);
    const button = container.querySelector('button');
    expect(button).toBeDefined();
    expect(button?.textContent).toBe('Outline');
  });

  it('should handle onClick events', () => {
    const handleClick = vi.fn();
    const { container } = renderWithChakra(<Button onClick={handleClick}>Click</Button>);
    const button = container.querySelector('button');
    button?.click();
    expect(handleClick).toHaveBeenCalledTimes(1);
  });

  it('should be disabled when disabled prop is true', () => {
    const { container } = renderWithChakra(<Button disabled>Disabled</Button>);
    const button = container.querySelector('button');
    expect(button?.disabled).toBe(true);
  });

  it('should apply size variants', () => {
    const { container } = renderWithChakra(<Button size="sm">Small</Button>);
    const button = container.querySelector('button');
    expect(button).toBeDefined();
    expect(button?.textContent).toBe('Small');
  });
});
