// Explicit one-time staging-seed maintenance. Never invoked by the journey wrapper.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export function arrangeListACapacity(exec = execFileSync) {
  const container = 'bp-v1b-20261127-db-1';
  const project = exec('docker', ['inspect', '--format',
    '{{index .Config.Labels "com.docker.compose.project"}}', container],
  { encoding: 'utf8', timeout: 30_000 }).trim();
  assert.equal(project, 'bp-v1b-20261127', 'capacity arrangement requires local stack B');
  return exec('docker', ['exec', '-i', container, 'psql', '-X', '-U', 'postgres',
    '-d', 'postgres', '-v', 'ON_ERROR_STOP=1'], {
    input: readFileSync(new URL('./list-a-capacity.sql', import.meta.url), 'utf8'),
    encoding: 'utf8', timeout: 30_000, stdio: ['pipe', 'pipe', 'inherit'],
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.stdout.write(arrangeListACapacity());
}
