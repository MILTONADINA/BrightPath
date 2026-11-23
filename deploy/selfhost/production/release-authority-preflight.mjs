#!/usr/bin/env node
// Read-only diagnostic, never a signer, deployer, activation or owner receipt.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(new URL('../../../backend/package.json', import.meta.url));
try {
  require('ts-node').register({
    project: fileURLToPath(new URL('../../../backend/tsconfig.json', import.meta.url)),
    transpileOnly: true,
  });
  const { inspectProductionBoot } = require(fileURLToPath(new URL('../../../backend/src/release-authority/production-boot-policy.loader.ts', import.meta.url)));
  // No serialized observation file is accepted as proof of running bytes or
  // shared clock/store/audit health. Those need an independent runtime probe.
  const result = inspectProductionBoot(process.env);
  for (const finding of result.findings) console.error(`RELEASE_AUTHORITY_DENIED:${finding}`);
  process.exitCode = 1;
} catch {
  // Never log configured paths, policy bytes or potentially sensitive errors.
  console.error('RELEASE_AUTHORITY_DENIED:PREFLIGHT_UNAVAILABLE');
  process.exitCode = 1;
}
