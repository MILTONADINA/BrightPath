import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

// Bounded diagnostic preservation run for the W2-01a R7 correction; not the
// canonical backend battery or real-PostgreSQL concurrency verification.
const backend = resolve(dirname(fileURLToPath(import.meta.url)), '../backend');
const modules = ['staff', 'queues', 'guardians', 'onboarding', 'misc'];
function specs(directory) {
  return readdirSync(join(backend, directory), { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return specs(path);
    return entry.name.endsWith('.spec.ts') && !entry.name.endsWith('.integration.spec.ts')
      ? [path]
      : [];
  });
}
const files = modules.flatMap((module) => specs(`src/${module}`)).sort();
files.push(
  'src/common/provisioning-saga.helper.spec.ts',
  'src/common/auth-provisioning-error.helper.spec.ts',
  'src/common/auth-user-rollback.helper.spec.ts',
  'src/auth/principal-capabilities.grant-rows.spec.ts'
);
console.log(
  `R7_TOUCHED_MODULE_SCOPE ${modules.join(',')} plus shared provisioning helpers and grant-row preservation`
);
console.log(
  `R7_TOUCHED_MODULE_COMMAND npx jest --runTestsByPath ${files.join(' ')} --maxWorkers=2`
);
const result = spawnSync('npx', ['jest', '--runTestsByPath', ...files, '--maxWorkers=2'], {
  cwd: backend,
  stdio: 'inherit',
});
if (result.error) console.error(result.error);
const rc = result.status ?? 1;
console.log(`R7_TOUCHED_MODULES files=${files.length} maxWorkers=2 rc=${rc}`);
process.exitCode = rc;
