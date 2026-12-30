import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';

import { FeaturesSection } from '@/components/landing/FeaturesSection';

type ObserverCallback = (entries: Array<{ isIntersecting: boolean }>) => void;

const installObserver = () => {
  const state: { callback: ObserverCallback | null; observed: Element[]; disconnected: boolean } = {
    callback: null,
    observed: [],
    disconnected: false,
  };
  class FakeObserver {
    constructor(cb: ObserverCallback) { state.callback = cb; }
    observe(el: Element) { state.observed.push(el); }
    disconnect() { state.disconnected = true; }
  }
  vi.stubGlobal('IntersectionObserver', FakeObserver);
  return state;
};

describe('FeaturesSection', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('renders the #features section heading and six feature cards, hidden until scrolled into view', () => {
    const io = installObserver();
    const { container } = render(<FeaturesSection />);
    expect(screen.getByRole('heading', { level: 2, name: 'Everything you need' })).toBeInTheDocument();
    const titles = screen.getAllByRole('heading', { level: 3 });
    expect(titles).toHaveLength(6);
    const section = container.querySelector('section#features');
    expect(io.observed).toEqual([section]);
    const card = titles[0].parentElement;
    expect(card).toHaveStyle({ opacity: '0' });
    act(() => { io.callback?.([{ isIntersecting: true }]); });
    expect(card).toHaveStyle({ opacity: '1' });
  });

  it('disconnects its observer on unmount', () => {
    const io = installObserver();
    const { unmount } = render(<FeaturesSection />);
    unmount();
    expect(io.disconnected).toBe(true);
  });
});
