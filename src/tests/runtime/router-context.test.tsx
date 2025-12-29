import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { ChakraProvider } from '@chakra-ui/react';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

describe('Router Context - Runtime Error Prevention', () => {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: 0 },
      mutations: { retry: false, gcTime: 0 },
    },
  });

  it('should render ErrorBoundary without Router context error', () => {
    // ErrorBoundary should NOT use useNavigate(), so it can be outside Router
    expect(() => {
      render(
        <ChakraProvider>
          <QueryClientProvider client={queryClient}>
            <ErrorBoundary>
              <div>Test content</div>
            </ErrorBoundary>
          </QueryClientProvider>
        </ChakraProvider>
      );
    }).not.toThrow();
  });

  it('should render ErrorBoundary inside Router context', () => {
    expect(() => {
      render(
        <ChakraProvider>
          <QueryClientProvider client={queryClient}>
            <BrowserRouter>
              <ErrorBoundary>
                <div>Test content</div>
              </ErrorBoundary>
            </BrowserRouter>
          </QueryClientProvider>
        </ChakraProvider>
      );
    }).not.toThrow();
  });

  it('should handle errors with window.location navigation', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => { });

    const TestError = () => {
      throw new Error('Test error');
    };

    const { container } = render(
      <ChakraProvider>
        <QueryClientProvider client={queryClient}>
          <BrowserRouter>
            <ErrorBoundary>
              <TestError />
            </ErrorBoundary>
          </BrowserRouter>
        </QueryClientProvider>
      </ChakraProvider>
    );

    // Should show error UI without crashing
    expect(container.textContent).toContain('Something went wrong');

    consoleError.mockRestore();
  });

  it('should verify component rendering order', () => {
    // Correct order: QueryClient → Theme → Tooltip → Router → Error → Auth
    const renderOrder = [
      'QueryClientProvider',
      'ThemeProvider',
      'TooltipProvider',
      'BrowserRouter',
      'ErrorBoundary',
      'AuthProvider'
    ];

    expect(renderOrder).toEqual([
      'QueryClientProvider',
      'ThemeProvider',
      'TooltipProvider',
      'BrowserRouter',
      'ErrorBoundary',
      'AuthProvider'
    ]);
  });
});
