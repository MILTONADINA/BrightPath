import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Bounded diagnostic preservation run for the W2-01a R10 correction; not the
// canonical backend battery or real-PostgreSQL concurrency verification.
const backend = resolve(dirname(fileURLToPath(import.meta.url)), '../backend');
const modules = [
  'staff',
  'queues',
  'guardians',
  'onboarding',
  'misc',
  'identity',
  'organization',
  'users',
  'gdpr',
  'admin',
];
function specs(directory) {
  return readdirSync(join(backend, directory), { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return specs(path);
    return entry.name.endsWith('.spec.ts') && !entry.name.endsWith('.integration.spec.ts')
      ? [path]
      : [];
  });
}
// Explicit diagnostic subset only; the default preservation scope is unchanged.
const selection = process.argv.find((arg) => arg.startsWith('--modules='));
const selected = selection ? selection.slice('--modules='.length).split(',') : modules;
if (selected.some((module) => !modules.includes(module))) throw new Error('Unknown module');
const files = selected.flatMap((module) => specs(`src/${module}`)).sort();
if (!selection)
  files.push(
    'src/common/provisioning-saga.helper.spec.ts',
    'src/common/auth-provisioning-error.helper.spec.ts',
    'src/common/auth-user-rollback.helper.spec.ts',
    'src/auth/principal-capabilities.grant-rows.spec.ts'
  );
console.log(
  `R10_TOUCHED_MODULE_SCOPE ${selected.join(',')}${selection ? ' (diagnostic subset)' : ' plus shared provisioning helpers and grant-row preservation'}`
);
// Wall-clock security probes must not compete with this process's transpilation
// workers. Preserve every suite and threshold, but run timing suites separately.
const timing = files.filter((file) =>
  /identity-FR-026-timing|f21-row-proofs-fr-025-fr-026|identity-feature-21-invitation-rows/.test(
    file
  )
);
const batches = [files.filter((file) => !timing.includes(file)), ...timing.map((file) => [file])];
let rc = 0;
for (const batch of batches) {
  const args = ['jest', '--runTestsByPath', ...batch, '--maxWorkers=2'];
  if (batch.length === 1) args.push('--detectOpenHandles');
  console.log(`R10_TOUCHED_MODULE_COMMAND npx ${args.join(' ')}`);
  const result = spawnSync('npx', args, { cwd: backend, stdio: 'inherit' });
  if (result.error) console.error(result.error);
  rc ||= result.status ?? 1;
}
console.log(`R10_TOUCHED_MODULES files=${files.length} maxWorkers=2 rc=${rc}`);
process.exitCode = rc;
