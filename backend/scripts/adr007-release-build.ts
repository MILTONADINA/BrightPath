import { readFileSync } from 'node:fs';
import {
  verifyReleaseBuild,
  type ReleaseBuildContract,
  type ReleaseBuildObservation,
} from '../src/release-catalogue/adr007-release-build.helper';

/** No application boot, environment loading, signing or activation. */
export function checkReleaseBuildFile(path: string): string[] {
  const input: {
    contract: ReleaseBuildContract;
    observed: ReleaseBuildObservation;
  } = JSON.parse(readFileSync(path, 'utf8'));
  return verifyReleaseBuild(input.contract, input.observed);
}

if (require.main === module) {
  try {
    if (process.argv.length !== 3)
      throw new Error(
        'usage: adr007-release-build.ts <artifact-observation.json>',
      );
    const findings = checkReleaseBuildFile(process.argv[2]);
    for (const finding of findings)
      process.stderr.write(`release-build: ${finding}\n`);
    process.stdout.write(`release-build: findings=${findings.length}\n`);
    process.exitCode = findings.length === 0 ? 0 : 1;
  } catch (error) {
    process.stderr.write(
      `release-build: ERROR ${error instanceof Error ? error.message : String(error)}\n`,
    );
    process.exitCode = 1;
  }
}
