import { spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptPath = fileURLToPath(import.meta.url);
const repoRoot = resolve(dirname(scriptPath), '..');

function assertCommandSucceeded(result, label) {
  if (result.error) {
    throw new Error(`${label} could not run: ${result.error.message}`);
  }
  if (result.status !== 0) {
    throw new Error(`${label} failed with exit ${result.status ?? 'unknown'}`);
  }
}

/**
 * Run both performance budgets and category thresholds against the LHR files
 * collected by the preceding GitHub Action step. The action currently ignores
 * the exit status of its own `lhci assert`; keeping assertions here makes a
 * missing binary, invalid config, or failed threshold fatal to the job.
 */
export function runLighthouseAssertions({
  cwd = repoRoot,
  executable = resolve(repoRoot, 'node_modules/.bin/lhci'),
  spawn = spawnSync,
} = {}) {
  const checks = [
    {
      label: 'Lighthouse budget assertion',
      args: ['assert', '--no-lighthouserc', '--budgetsFile=apps/portal/lighthouse-budget.json'],
    },
    {
      label: 'Lighthouse category assertion',
      args: ['assert', '--config=.lighthouserc.json'],
    },
  ];

  for (const check of checks) {
    const result = spawn(executable, check.args, { cwd, stdio: 'inherit' });
    assertCommandSucceeded(result, check.label);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === scriptPath) {
  try {
    runLighthouseAssertions();
  } catch (error) {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  }
}
