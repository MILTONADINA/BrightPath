// INV-VERIFY-173: suite-owned fixture roots, registered before setup can fail.
import { existsSync, mkdtempSync as createTemp, rmSync } from 'node:fs';

const cleanups: (() => void)[] = [];
afterAll(() => {
  const errors = [];
  for (const cleanup of cleanups.reverse()) {
    try {
      cleanup();
    } catch (error) {
      errors.push(error);
    }
  }
  if (errors.length)
    throw new AggregateError(errors, 'temporary fixture cleanup failed');
});

export function ownTempRoot(root: string): string {
  cleanups.push(() => {
    rmSync(root, { recursive: true, force: true });
    expect(existsSync(root)).toBe(false);
  });
  return root;
}

export function mkdtempSync(prefix: string): string {
  return ownTempRoot(createTemp(prefix));
}

// A child created these synthetic files and transferred ownership via stdout.
export function ownResponseArtifact(root: string): string {
  ownTempRoot(root);
  cleanups.push(() => rmSync(`${root}-artifact.json`, { force: true }));
  return root;
}
