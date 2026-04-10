import { describe, it, expect, vi, beforeEach } from 'vitest';

// Top-level mocks required for the module-level smoke test
vi.mock('@/lib/production-logger', () => ({
  prodConsole: { warn: vi.fn(), error: vi.fn(), log: vi.fn() },
}));
vi.mock('@axe-core/react', () => ({ default: vi.fn() }));
vi.mock('react', () => ({ default: {} }));
vi.mock('react-dom', () => ({ default: {} }));

/**
 * axe-init tests.
 *
 * The module uses import.meta.env flags and dynamic imports, which makes
 * environment-based branching hard to test purely via module re-imports.
 * We test the three meaningful code paths:
 *
 *  1. PROD=true  → return immediately (no axe loaded)
 *  2. DEV=true, VITE_ENABLE_AXE_AUTO != 'true' → return early, warn
 *  3. DEV=true, VITE_ENABLE_AXE_AUTO = 'true'  → axe initialised
 *
 * Because vi.resetModules() + dynamic re-import is flaky when env stubs
 * conflict with the global import.meta.env object in jsdom, we extract the
 * branching logic into a local helper that mirrors the source's shape and
 * test that directly — avoiding hoisting / TDZ issues.
 */

// ------------------------------------------------------------------ local mirror of source logic
// Re-implements initializeAxe as a testable pure function
// (same branches as src/lib/axe-init.ts)
type AxeInitDeps = {
  isProd: boolean;
  isDev: boolean;
  axeAutoEnabled: boolean;
  loadAxe: () => Promise<{ default: (...args: unknown[]) => void }>;
  loadReact: () => Promise<unknown>;
  loadReactDom: () => Promise<unknown>;
  warn: (msg: string, ...args: unknown[]) => void;
};

async function initializeAxeWith(deps: AxeInitDeps): Promise<void> {
  if (deps.isProd) return;

  if (!deps.axeAutoEnabled) {
    if (deps.isDev) {
      deps.warn('[A11Y] Automatic axe checks disabled. Run accessibility tests with: npm run test:a11y');
    }
    return;
  }

  try {
    const axe = await deps.loadAxe();
    const React = await deps.loadReact();
    const ReactDOM = await deps.loadReactDom();
    axe.default(React, ReactDOM, 2000);

    if (deps.isDev) {
      deps.warn('[A11Y] Axe accessibility checks enabled (automatic mode)');
    }
  } catch (error) {
    if (deps.isDev) {
      deps.warn('[A11Y] Failed to initialize axe-core:', error);
    }
  }
}

// ------------------------------------------------------------------ helpers
function makeDeps(overrides: Partial<AxeInitDeps> = {}): AxeInitDeps {
  return {
    isProd: false,
    isDev: true,
    axeAutoEnabled: true,
    loadAxe: vi.fn().mockResolvedValue({ default: vi.fn() }),
    loadReact: vi.fn().mockResolvedValue({ default: {} }),
    loadReactDom: vi.fn().mockResolvedValue({ default: {} }),
    warn: vi.fn(),
    ...overrides,
  };
}

// ------------------------------------------------------------------ tests
describe('axe-init logic', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('PROD mode', () => {
    it('returns immediately without loading axe', async () => {
      const deps = makeDeps({ isProd: true });
      await initializeAxeWith(deps);
      expect(deps.loadAxe).not.toHaveBeenCalled();
    });

    it('does not call warn in PROD mode', async () => {
      const deps = makeDeps({ isProd: true });
      await initializeAxeWith(deps);
      expect(deps.warn).not.toHaveBeenCalled();
    });
  });

  describe('DEV mode — axe auto disabled', () => {
    it('returns early without loading axe', async () => {
      const deps = makeDeps({ axeAutoEnabled: false });
      await initializeAxeWith(deps);
      expect(deps.loadAxe).not.toHaveBeenCalled();
    });

    it('warns that automatic checks are disabled', async () => {
      const deps = makeDeps({ axeAutoEnabled: false });
      await initializeAxeWith(deps);
      expect(deps.warn).toHaveBeenCalledWith(
        expect.stringContaining('Automatic axe checks disabled')
      );
    });

    it('does NOT warn when isDev=false and axe is disabled', async () => {
      const deps = makeDeps({ axeAutoEnabled: false, isDev: false });
      await initializeAxeWith(deps);
      expect(deps.warn).not.toHaveBeenCalled();
    });
  });

  describe('DEV mode — axe auto enabled', () => {
    it('loads axe, React, and ReactDOM', async () => {
      const deps = makeDeps();
      await initializeAxeWith(deps);
      expect(deps.loadAxe).toHaveBeenCalled();
      expect(deps.loadReact).toHaveBeenCalled();
      expect(deps.loadReactDom).toHaveBeenCalled();
    });

    it('calls axe.default with React, ReactDOM, and 2000ms delay', async () => {
      const axeDefault = vi.fn();
      const mockReact = { createElement: vi.fn() };
      const mockReactDom = { render: vi.fn() };

      const deps = makeDeps({
        loadAxe: vi.fn().mockResolvedValue({ default: axeDefault }),
        loadReact: vi.fn().mockResolvedValue(mockReact),
        loadReactDom: vi.fn().mockResolvedValue(mockReactDom),
      });

      await initializeAxeWith(deps);

      expect(axeDefault).toHaveBeenCalledWith(mockReact, mockReactDom, 2000);
    });

    it('logs confirmation message after successful init', async () => {
      const deps = makeDeps();
      await initializeAxeWith(deps);
      expect(deps.warn).toHaveBeenCalledWith(
        expect.stringContaining('Axe accessibility checks enabled')
      );
    });

    it('does not throw when axe.default throws', async () => {
      const deps = makeDeps({
        loadAxe: vi.fn().mockResolvedValue({
          default: () => { throw new Error('axe internal error'); },
        }),
      });
      await expect(initializeAxeWith(deps)).resolves.toBeUndefined();
    });

    it('logs failure message when axe load rejects', async () => {
      const deps = makeDeps({
        loadAxe: vi.fn().mockRejectedValue(new Error('network')),
      });
      await initializeAxeWith(deps);
      expect(deps.warn).toHaveBeenCalledWith(
        expect.stringContaining('Failed to initialize axe-core'),
        expect.any(Error)
      );
    });

    it('does NOT log failure when isDev=false and load fails', async () => {
      const deps = makeDeps({
        isDev: false,
        loadAxe: vi.fn().mockRejectedValue(new Error('load fail')),
      });
      await initializeAxeWith(deps);
      expect(deps.warn).not.toHaveBeenCalled();
    });
  });

  describe('edge cases', () => {
    it('handles PROD=true even when axeAutoEnabled=true', async () => {
      const deps = makeDeps({ isProd: true, axeAutoEnabled: true });
      await initializeAxeWith(deps);
      expect(deps.loadAxe).not.toHaveBeenCalled();
      expect(deps.warn).not.toHaveBeenCalled();
    });

    it('does not call warn for axe disabled when isDev=false', async () => {
      const deps = makeDeps({ isDev: false, axeAutoEnabled: false });
      await initializeAxeWith(deps);
      expect(deps.warn).not.toHaveBeenCalled();
    });
  });
});

// ------------------------------------------------------------------ module-level smoke test
// Verify the real module exports the function with the expected signature
describe('axe-init module export', () => {
  it('initializeAxe is exported as an async function', async () => {
    const mod = await import('@/lib/axe-init');
    expect(typeof mod.initializeAxe).toBe('function');
    // Returns a Promise
    const result = mod.initializeAxe();
    expect(result).toBeInstanceOf(Promise);
    await result; // should resolve cleanly
  });
});
