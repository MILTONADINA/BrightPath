/**
 * Runtime accessibility checks using @axe-core/react
 * Only runs in development mode
 */

export async function initializeAxe() {
  if (import.meta.env.PROD) return;

  try {
    const axe = await import('@axe-core/react');
    const React = await import('react');
    const ReactDOM = await import('react-dom');
    
    // @ts-ignore - axe-core types
    axe.default(React, ReactDOM, 1000);
    
    console.log('[A11Y] Axe accessibility checks enabled');
  } catch (error) {
    console.warn('[A11Y] Failed to initialize axe-core:', error);
  }
}
