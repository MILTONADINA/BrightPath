/**
 * Axe helper to prevent concurrency issues
 * Ensures only one axe run happens at a time
 */

import { axe as jestAxe } from 'jest-axe';

let axeRunning = false;

// jest-axe is declared untyped (src/types/jest-axe.d.ts), so its AxeOptions
// cannot be imported as a type; describe the options object directly.
async function runAxeSafely(container: HTMLElement, options?: Record<string, unknown>) {
  // Wait for any running axe instance to complete
  while (axeRunning) {
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  axeRunning = true;
  try {
    const results = await jestAxe(container, options);
    return results;
  } finally {
    // Add a small delay before releasing the lock
    await new Promise(resolve => setTimeout(resolve, 50));
    axeRunning = false;
  }
}

export { runAxeSafely as axe };

