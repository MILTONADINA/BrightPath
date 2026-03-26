/**
 * Axe helper for accessibility testing with Vitest
 * 
 * This module provides utilities for running axe-core accessibility tests
 * within Vitest test suites.
 */

import { configureAxe } from 'jest-axe';

/**
 * Configured axe instance for accessibility testing
 * 
 * Usage:
 * ```typescript
 * import { runAxe } from '@/tests/setup/axe-helper';
 * 
 * test('should have no accessibility violations', async () => {
 *   const { container } = render(<YourComponent />);
 *   const results = await runAxe(container);
 *   expect(results).toHaveNoViolations();
 * });
 * ```
 */
export const runAxe = configureAxe({
  rules: {
    // Customize rules if needed
    // Example: disable color-contrast for now if you're working on it
    // 'color-contrast': { enabled: false },
  },
});
