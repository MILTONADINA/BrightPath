/**
 * Tests for ErrorDisplay component
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';

// Mock react-router-dom
const mockNavigate = vi.fn();
vi.mock('react-router-dom', () => ({
  useNavigate: () => mockNavigate,
}));

// Mock error-messages
vi.mock('@/lib/error-messages', () => ({
  getUserFriendlyError: vi.fn(),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { error: vi.fn(), warn: vi.fn(), log: vi.fn() },
}));

// Mock MUI icons
vi.mock('@mui/icons-material/ArrowBack', () => ({
  default: () => React.createElement('span', { 'data-testid': 'arrow-back-icon' }),
}));
vi.mock('@mui/icons-material/Error', () => ({
  default: (props: Record<string, unknown>) => React.createElement('span', { 'data-testid': 'error-icon', ...props }),
}));
vi.mock('@mui/icons-material/OpenInNew', () => ({
  default: () => React.createElement('span', { 'data-testid': 'open-new-icon' }),
}));
vi.mock('@mui/icons-material/Refresh', () => ({
  default: () => React.createElement('span', { 'data-testid': 'refresh-icon' }),
}));

import { ErrorDisplay } from '@/components/error/ErrorDisplay';
import { getUserFriendlyError } from '@/lib/error-messages';

const mockGetUserFriendlyError = getUserFriendlyError as ReturnType<typeof vi.fn>;

describe('ErrorDisplay', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockGetUserFriendlyError.mockReturnValue({
      title: 'Something went wrong',
      message: 'An error occurred while loading.',
      action: undefined,
      actionLabel: undefined,
    });
  });

  it('renders inline variant by default', () => {
    render(React.createElement(ErrorDisplay, { error: new Error('test') }));
    expect(screen.getByText('Something went wrong')).toBeDefined();
    expect(screen.getByText('An error occurred while loading.')).toBeDefined();
  });

  it('passes error and context to getUserFriendlyError', () => {
    const error = new Error('Network error');
    render(React.createElement(ErrorDisplay, { error, context: 'loading students' }));
    expect(mockGetUserFriendlyError).toHaveBeenCalledWith(error, 'loading students');
  });

  it('shows retry button when onRetry is provided and showRetry is true', () => {
    const onRetry = vi.fn();
    mockGetUserFriendlyError.mockReturnValue({
      title: 'Error',
      message: 'Failed',
      action: 'back',
      actionLabel: 'Go Back',
    });

    render(React.createElement(ErrorDisplay, { error: new Error('err'), onRetry }));
    const retryBtn = screen.getByText('Retry');
    expect(retryBtn).toBeDefined();
    fireEvent.click(retryBtn);
    expect(onRetry).toHaveBeenCalled();
  });

  it('hides retry button when showRetry is false', () => {
    mockGetUserFriendlyError.mockReturnValue({
      title: 'Error',
      message: 'Failed',
      action: undefined,
      actionLabel: undefined,
    });

    render(
      React.createElement(ErrorDisplay, {
        error: new Error('err'),
        onRetry: vi.fn(),
        showRetry: false,
      })
    );
    expect(screen.queryByText('Retry')).toBeNull();
  });

  it('shows dismiss button when onDismiss is provided', () => {
    const onDismiss = vi.fn();
    mockGetUserFriendlyError.mockReturnValue({
      title: 'Error',
      message: 'Failed',
      action: 'retry',
      actionLabel: 'Retry',
    });

    render(React.createElement(ErrorDisplay, { error: new Error('err'), onRetry: vi.fn(), onDismiss }));
    const dismissBtn = screen.getByText('Dismiss');
    fireEvent.click(dismissBtn);
    expect(onDismiss).toHaveBeenCalled();
  });

  it('handles retry action', () => {
    const onRetry = vi.fn();
    mockGetUserFriendlyError.mockReturnValue({
      title: 'Error',
      message: 'Failed',
      action: 'retry',
      actionLabel: 'Try Again',
    });

    render(React.createElement(ErrorDisplay, { error: new Error('err'), onRetry }));
    const btn = screen.getByText('Try Again');
    fireEvent.click(btn);
    expect(onRetry).toHaveBeenCalled();
  });

  it('handles back action via navigate(-1)', () => {
    mockGetUserFriendlyError.mockReturnValue({
      title: 'Error',
      message: 'Not found',
      action: 'back',
      actionLabel: 'Go Back',
    });

    render(React.createElement(ErrorDisplay, { error: new Error('err') }));
    const btn = screen.getByText('Go Back');
    fireEvent.click(btn);
    expect(mockNavigate).toHaveBeenCalledWith(-1);
  });

  it('handles refresh action', () => {
    const reloadMock = vi.fn();
    Object.defineProperty(window, 'location', {
      value: { ...window.location, reload: reloadMock },
      writable: true,
    });

    mockGetUserFriendlyError.mockReturnValue({
      title: 'Error',
      message: 'Stale data',
      action: 'refresh',
      actionLabel: 'Refresh Page',
    });

    render(React.createElement(ErrorDisplay, { error: new Error('err') }));
    const btn = screen.getByText('Refresh Page');
    fireEvent.click(btn);
    expect(reloadMock).toHaveBeenCalled();
  });

  it('handles route navigation action', () => {
    mockGetUserFriendlyError.mockReturnValue({
      title: 'Error',
      message: 'Access denied',
      action: '/settings',
      actionLabel: 'Go to Settings',
    });

    render(React.createElement(ErrorDisplay, { error: new Error('err') }));
    const btn = screen.getByText('Go to Settings');
    fireEvent.click(btn);
    expect(mockNavigate).toHaveBeenCalledWith('/settings');
  });

  it('renders card variant', () => {
    render(React.createElement(ErrorDisplay, { error: new Error('err'), variant: 'card' }));
    expect(screen.getByText('Something went wrong')).toBeDefined();
  });

  it('renders page variant with Go to Dashboard button', () => {
    mockGetUserFriendlyError.mockReturnValue({
      title: 'Page Error',
      message: 'The page could not be loaded.',
      action: 'retry',
      actionLabel: 'Try Again',
    });

    render(
      React.createElement(ErrorDisplay, {
        error: new Error('err'),
        variant: 'page',
        onRetry: vi.fn(),
      })
    );

    expect(screen.getByText('Page Error')).toBeDefined();
    const dashBtn = screen.getByText('Go to Dashboard');
    expect(dashBtn).toBeDefined();
    fireEvent.click(dashBtn);
    expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
  });

  it('page variant shows retry button when action is not retry', () => {
    const onRetry = vi.fn();
    mockGetUserFriendlyError.mockReturnValue({
      title: 'Error',
      message: 'Failed',
      action: 'back',
      actionLabel: 'Go Back',
    });

    render(
      React.createElement(ErrorDisplay, {
        error: new Error('err'),
        variant: 'page',
        onRetry,
      })
    );

    const retryBtn = screen.getByText('Retry');
    fireEvent.click(retryBtn);
    expect(onRetry).toHaveBeenCalled();
  });

  it('applies custom className', () => {
    const { container } = render(
      React.createElement(ErrorDisplay, {
        error: new Error('err'),
        className: 'custom-class',
      })
    );
    // The inline variant wraps in Alert; check className on first element
    expect(container.querySelector('.custom-class')).toBeDefined();
  });

  it('handles download-template action without crashing', () => {
    mockGetUserFriendlyError.mockReturnValue({
      title: 'Import Error',
      message: 'Wrong format',
      action: 'download-template',
      actionLabel: 'Download Template',
    });

    render(React.createElement(ErrorDisplay, { error: new Error('err') }));
    const btn = screen.getByText('Download Template');
    // Should not throw
    expect(() => fireEvent.click(btn)).not.toThrow();
  });

  it('handles navigation errors silently', () => {
    mockNavigate.mockImplementation(() => {
      throw new Error('Navigation failed');
    });
    mockGetUserFriendlyError.mockReturnValue({
      title: 'Error',
      message: 'Access denied',
      action: '/settings',
      actionLabel: 'Go to Settings',
    });

    render(React.createElement(ErrorDisplay, { error: new Error('err') }));
    const btn = screen.getByText('Go to Settings');
    // Should not throw despite navigate failure
    expect(() => fireEvent.click(btn)).not.toThrow();
  });
});
