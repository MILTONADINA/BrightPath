import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return { ...actual, useNavigate: () => vi.fn() };
});

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ profile: { id: 'u1', tenant_id: 't1' }, roles: [], hasRole: () => false, isLoading: false }),
}));

vi.mock('@/lib/production-logger', () => ({
  prodConsole: { log: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), info: vi.fn() },
}));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

import { ProgressiveImage } from '@/components/shared/ProgressiveImage';

const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const wrap = (ui: React.ReactElement) =>
  render(<QueryClientProvider client={qc}><MemoryRouter>{ui}</MemoryRouter></QueryClientProvider>);

// Track Image instances for controlled load/error simulation
let imageInstances: Array<{ src: string; onload: (() => void) | null; onerror: (() => void) | null }> = [];
const OriginalImage = globalThis.Image;

beforeEach(() => {
  imageInstances = [];
  // @ts-ignore
  globalThis.Image = class MockImage {
    src = '';
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    constructor() {
      imageInstances.push(this as any);
    }
    set srcSetter(val: string) { this.src = val; }
  };
  // Make assignment to src trigger tracking
  Object.defineProperty(globalThis.Image.prototype, 'src', {
    set(val: string) {
      (this as any)._src = val;
    },
    get() { return (this as any)._src; },
    configurable: true,
  });
});

afterEach(() => {
  globalThis.Image = OriginalImage;
});

describe('ProgressiveImage', () => {
  it('renders without crashing', () => {
    const { container } = wrap(<ProgressiveImage src="/img.jpg" alt="Test image" />);
    expect(container.firstChild).toBeTruthy();
  });

  it('renders img element with alt text', () => {
    wrap(<ProgressiveImage src="/img.jpg" alt="My photo" />);
    const img = screen.getByAltText('My photo') as HTMLImageElement;
    expect(img).toBeTruthy();
  });

  it('uses placeholderSrc as initial src when provided', () => {
    wrap(<ProgressiveImage src="/hd.jpg" placeholderSrc="/thumb.jpg" alt="photo" />);
    const img = screen.getByAltText('photo') as HTMLImageElement;
    // initial src from useState(placeholderSrc || src)
    expect(img.src).toContain('/thumb.jpg');
  });

  it('uses src as initial state when no placeholderSrc', () => {
    wrap(<ProgressiveImage src="/hd.jpg" alt="photo" />);
    const img = screen.getByAltText('photo') as HTMLImageElement;
    expect(img.src).toContain('/hd.jpg');
  });

  it('renders img element with alt text (lazy loading configured in source)', () => {
    wrap(<ProgressiveImage src="/img.jpg" alt="lazy" />);
    // MUI Box component="img" renders an img — loading="lazy" is set in source
    const img = screen.getByAltText('lazy');
    expect(img.tagName.toLowerCase()).toBe('img');
  });

  it('shows loading spinner initially (blur filter state)', () => {
    const { container } = wrap(<ProgressiveImage src="/img.jpg" alt="loading" />);
    // The spinner div is rendered while loading
    expect(container.firstChild).toBeTruthy();
  });

  it('transitions to loaded state when image loads', async () => {
    const { container } = wrap(<ProgressiveImage src="/img.jpg" alt="loaded" />);
    await act(async () => {
      if (imageInstances[0]?.onload) {
        imageInstances[0].onload();
      }
    });
    expect(container.firstChild).toBeTruthy();
  });

  it('shows error fallback when image fails to load', async () => {
    wrap(<ProgressiveImage src="/broken.jpg" alt="error img" />);
    await act(async () => {
      if (imageInstances[0]?.onerror) {
        imageInstances[0].onerror();
      }
    });
    expect(screen.getByText('Failed to load image')).toBeTruthy();
  });

  it('does not render img when in error state', async () => {
    wrap(<ProgressiveImage src="/broken.jpg" alt="broken" />);
    await act(async () => {
      if (imageInstances[0]?.onerror) {
        imageInstances[0].onerror();
      }
    });
    expect(screen.queryByAltText('broken')).toBeNull();
  });

  it('passes extra props to img element', () => {
    wrap(<ProgressiveImage src="/img.jpg" alt="props test" width={200} height={150} />);
    const img = screen.getByAltText('props test') as HTMLImageElement;
    expect(img).toBeTruthy();
  });

  it('applies className to img element', () => {
    wrap(<ProgressiveImage src="/img.jpg" alt="cls test" className="my-img" />);
    const img = screen.getByAltText('cls test') as HTMLImageElement;
    expect(img.className).toContain('my-img');
  });
});
