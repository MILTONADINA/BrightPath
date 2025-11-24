/**
 * Runtime accessibility checks using @axe-core/react
 * Only runs in development mode
 */

export async function initializeAxe() {
  if (import.meta.env.PROD) return;

  // Disable automatic axe checks - we have explicit a11y test suites
  // Automatic checks cause false positives during page initialization
  // To re-enable: set VITE_ENABLE_AXE_AUTO=true in .env
  if (import.meta.env.VITE_ENABLE_AXE_AUTO !== 'true') {
    // Axe is dev-only, console.warn is acceptable here
    if (import.meta.env.DEV) {
      console.warn('[A11Y] Automatic axe checks disabled. Run accessibility tests with: npm run test:a11y');
    }
    return;
  }

  try {
    const axe = await import('@axe-core/react');
    const React = await import('react');
    const ReactDOM = await import('react-dom');

    // Delay to allow page to fully render before checking
    // axe-core types are not fully typed in this dynamic import
    ;(axe as any).default(React, ReactDOM, 2000);

    // Axe is dev-only, console.warn is acceptable here
    if (import.meta.env.DEV) {
      console.warn('[A11Y] Axe accessibility checks enabled (automatic mode)');
    }
  } catch (error) {
    // Axe is dev-only, console.warn is acceptable here
    if (import.meta.env.DEV) {
      console.warn('[A11Y] Failed to initialize axe-core:', error);
    }
  }
}
