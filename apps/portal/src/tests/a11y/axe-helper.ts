/**
 * Axe helper to prevent concurrency issues
 * Ensures only one axe run happens at a time
 */

import { axe as jestAxe, AxeOptions } from 'jest-axe';

let axeRunning = false;

async function runAxeSafely(container: HTMLElement, options?: AxeOptions) {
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

