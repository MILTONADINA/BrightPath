import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import {
  discoverReleaseControllers,
  extractReleaseInventory,
} from '../src/release-catalogue/adr007-release-inventory.helper';
import {
  extractExecutableRegistrations,
  type ExecutableRegistration,
} from '../src/release-catalogue/adr007-executable-registration.helper';
import {
  verifyReleaseBuild,
  type ReleaseBuildContract,
  type ReleaseBuildObservation,
} from '../src/release-catalogue/adr007-release-build.helper';

/** Build callers supply loaded executable classes and actual adapter registrations.
 * The compiled inventory is always extracted here, never copied from entries.
 */
export function verifyExecutableReleaseBuild(
  contract: ReleaseBuildContract,
  controllers: readonly { prototype: object }[],
  registrations: readonly ExecutableRegistration[],
  surfaces: Omit<ReleaseBuildObservation, 'compiled'>,
  artifactMember: string,
): string[] {
  const compiled = extractReleaseInventory(
    discoverReleaseControllers(controllers),
    extractExecutableRegistrations(registrations, artifactMember),
    artifactMember,
  );
  return verifyReleaseBuild(contract, { ...surfaces, compiled });
}

/** No application boot, environment loading, signing or activation. */
export function checkReleaseBuildFile(path: string): string[] {
  const input: {
    contract: ReleaseBuildContract;
    observed: ReleaseBuildObservation;
    executable_module: string;
    artifact_member: string;
  } = JSON.parse(readFileSync(path, 'utf8'));
  if (typeof input.executable_module !== 'string' || !input.executable_module) {
    throw new Error('MISSING_EXECUTABLE_ARTIFACT_MODULE');
  }
  const executable: {
    controllers: readonly { prototype: object }[];
    registrations: readonly ExecutableRegistration[];
  } = require(resolve(dirname(path), input.executable_module));
  return verifyExecutableReleaseBuild(
    input.contract,
    executable.controllers,
    executable.registrations,
    input.observed,
    input.artifact_member,
  );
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
