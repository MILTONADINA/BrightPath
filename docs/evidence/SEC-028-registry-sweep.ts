/** Offline SEC-028 candidate inventory; no provider or database access. */
import { readFileSync, writeFileSync } from 'node:fs';
import { relative, resolve } from 'node:path';
import {
  bffErrorSources,
  referencedErrorCodes,
  sourceFiles,
  sourceRoot,
} from '../../backend/src/auth/bff-error-reachability.spec-helper';
import { registryEntryFor } from '../../backend/src/common/errors/error-contract.registry';

const output = resolve(
  process.argv[2] ?? 'docs/evidence/defense-scans-20261207/strix-qwen/fix-registry-sweep.json'
);
const all = sourceFiles(sourceRoot).filter((path) => !path.includes('/common/errors/'));
const sources = new Map(all.map((path) => [path, readFileSync(path, 'utf8')]));
const references = referencedErrorCodes(sources);
const unresolved = [...references].filter(([code]) => !registryEntryFor(code));
const families = new Map<string, Array<{ code: string; sites: string[] }>>();
for (const [code, sites] of unresolved) {
  for (const family of new Set(sites.map((site) => site.split('/')[0]))) {
    const rows = families.get(family) ?? [];
    rows.push({ code, sites: sites.filter((site) => site.startsWith(family + '/')) });
    families.set(family, rows);
  }
}
const bff = referencedErrorCodes(bffErrorSources());
const bffUnregistered = [...bff.keys()].filter((code) => !registryEntryFor(code));
if (bffUnregistered.length) throw new Error(`BFF registry gap: ${bffUnregistered.join(',')}`);
const report = {
  scope:
    'Static production ErrorCode references grouped by source family; candidates, not proof of dynamic reachability. Includes comparisons and disabled operations. Global/common helpers can affect additional route families. Raw strings and dynamic codes need separate review.',
  bff: { codes: bff.size, unresolved: bffUnregistered, traced: Object.fromEntries(bff) },
  remaining: Object.fromEntries([...families].sort(([a], [b]) => a.localeCompare(b))),
  rawFallbacks: [
    'CONFLICT',
    'PAYLOAD_TOO_LARGE',
    'UNPROCESSABLE_ENTITY',
    'BAD_GATEWAY',
    'SERVICE_UNAVAILABLE',
    'GATEWAY_TIMEOUT',
    'UNKNOWN_ERROR',
  ].filter((code) => !registryEntryFor(code)),
};
writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
console.log(
  `BFF_REGISTRY_SWEEP: ${bff.size} traced domain codes; ${bffUnregistered.length} unregistered`
);
console.log(`REGISTRY_RESIDUAL_FAMILIES: ${[...families.keys()].sort().join(', ')}`);
console.log(
  `REGISTRY_RESIDUAL_INVENTORY: ${unresolved.length} distinct candidate codes in ${families.size} source families; ${relative(process.cwd(), output)}`
);
