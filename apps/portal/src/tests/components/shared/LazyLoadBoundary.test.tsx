import { describe, it, expect } from 'vitest';
import { lazy } from 'react';
import { render, screen } from '@testing-library/react';

import { LazyLoadBoundary } from '@/components/shared/LazyLoadBoundary';

describe('LazyLoadBoundary', () => {
  it('renders ready children directly', () => {
    render(<LazyLoadBoundary><span>content</span></LazyLoadBoundary>);
    expect(screen.getByText('content')).toBeInTheDocument();
    expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
  });

  it('shows the default "Loading..." spinner while a lazy child is pending, then the child', async () => {
    let resolve: (m: { default: () => JSX.Element }) => void = () => undefined;
    const Lazy = lazy(() => new Promise<{ default: () => JSX.Element }>((r) => { resolve = r; }));
    render(<LazyLoadBoundary><Lazy /></LazyLoadBoundary>);
    expect(screen.getByText('Loading...')).toBeInTheDocument();
    resolve({ default: () => <span>loaded page</span> });
    expect(await screen.findByText('loaded page')).toBeInTheDocument();
    expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
  });

  it('uses a custom fallback when provided', () => {
    const Lazy = lazy(() => new Promise<{ default: () => JSX.Element }>(() => undefined));
    render(<LazyLoadBoundary fallback={<p>Please wait</p>}><Lazy /></LazyLoadBoundary>);
    expect(screen.getByText('Please wait')).toBeInTheDocument();
    expect(screen.queryByText('Loading...')).not.toBeInTheDocument();
  });
});
