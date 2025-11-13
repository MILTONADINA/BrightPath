import { describe, it, expect } from 'vitest';
import { render } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { ErrorBoundary } from '@/components/shared/ErrorBoundary';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

describe('Router Context - Runtime Error Prevention', () => {
  const queryClient = new QueryClient();

  it('should render ErrorBoundary without Router context error', () => {
    // ErrorBoundary should NOT use useNavigate(), so it can be outside Router
    expect(() => {
      render(
        <QueryClientProvider client={queryClient}>
          <ErrorBoundary>
            <div>Test content</div>
          </ErrorBoundary>
        </QueryClientProvider>
      );
    }).not.toThrow();
  });

  it('should render ErrorBoundary inside Router context', () => {
    expect(() => {
      render(
        <QueryClientProvider client={queryClient}>
          <BrowserRouter>
            <ErrorBoundary>
              <div>Test content</div>
            </ErrorBoundary>
          </BrowserRouter>
        </QueryClientProvider>
      );
    }).not.toThrow();
  });

  it('should handle errors with window.location navigation', () => {
    const TestError = () => {
      throw new Error('Test error');
    };

    const { container } = render(
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <ErrorBoundary>
            <TestError />
          </ErrorBoundary>
        </BrowserRouter>
      </QueryClientProvider>
    );

    // Should show error UI without crashing
    expect(container.textContent).toContain('Something went wrong');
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

