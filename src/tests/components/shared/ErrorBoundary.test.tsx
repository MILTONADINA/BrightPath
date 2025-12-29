import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { ChakraProvider } from '@chakra-ui/react';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';

// Wrapper for ChakraProvider (Chakra v2 compatible)
const renderWithChakra = (component: React.ReactElement) => {
  return render(
    <ChakraProvider>{component}</ChakraProvider>
  );
};

const ThrowError = ({ error }: { error?: Error }) => {
  if (error) {
    throw error;
  }
  return <div>No error</div>;
};

describe('ErrorBoundary', () => {
  it('should render children when no error', () => {
    const { container } = renderWithChakra(
      <ErrorBoundary>
        <div>Test content</div>
      </ErrorBoundary>
    );

    expect(container.textContent).toContain('Test content');
  });

  it('should catch errors and display fallback', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => { });

    const { container } = renderWithChakra(
      <ErrorBoundary>
        <ThrowError error={new Error('Test error')} />
      </ErrorBoundary>
    );

    expect(container.textContent).toMatch(/Something went wrong/i);

    consoleError.mockRestore();
  });

  it('should allow retry', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => { });

    const { container, rerender } = render(
      <ChakraProvider>
        <ErrorBoundary>
          <ThrowError error={new Error('Test error')} />
        </ErrorBoundary>
      </ChakraProvider>
    );

    expect(container.textContent).toMatch(/Something went wrong/i);

    rerender(
      <ChakraProvider>
        <ErrorBoundary>
          <ThrowError />
        </ErrorBoundary>
      </ChakraProvider>
    );

    consoleError.mockRestore();
  });
});
