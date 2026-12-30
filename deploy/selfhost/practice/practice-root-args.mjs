// Argument parsers of gen-practice-release-root.mjs, kept import-safe (no side effects) so the
// runbook/README command checks (deploy/selfhost/tests/practice-runbook-commands.test.mjs) run the
// documented argv through the exact parser the CLI uses.
import { resolve } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { refuse } = require('./practice-root-core.cjs');
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const IDENT = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;

export function parseArgs(argv) {
  const out = { omit: [] };
  for (let i = 0; i < argv.length; i += 2) {
    const [flag, value] = [argv[i], argv[i + 1]];
    if (!flag?.startsWith('--') || value === undefined) refuse(`Refusing argument ${flag ?? ''}`);
    const name = flag.slice(2);
    if (name === 'omit') out.omit.push(value);
    else if (
      [
        'backend',
        'out',
        'instance',
        'environment',
        'tenant',
        'school',
        'version',
        'boot-policy',
        'profile-contract-set',
        'serve',
        'socket-dir',
      ].includes(name)
    )
      out[name] = value;
    else if (name === 'artifact-root') out.artifactRoot = resolve(value);
    else if (name === 'response-proof-script') out.responseProofScript = resolve(value);
    else refuse(`Refusing unknown argument ${flag}`);
  }
  for (const name of ['backend', 'out', 'instance', 'environment'])
    if (!out[name]) refuse(`Refusing: --${name} is required`);
  if (!out.environment.startsWith('practice-') || !IDENT.test(out.environment))
    refuse('Refusing: --environment must be a practice-* identifier');
  if (!IDENT.test(out.instance)) refuse('Refusing: --instance must be an identifier');
  if (out['profile-contract-set'] !== 'publication-school' && (!UUID.test(out.tenant) || !UUID.test(out.school)))
    refuse('Refusing: --tenant and --school must be uuids');
  out.version = Number(out.version ?? '1');
  if (!Number.isInteger(out.version) || out.version < 1)
    refuse('Refusing: --version must be a positive integer');
  if (out['boot-policy'] !== undefined && !['v2', 'v3', 'v4'].includes(out['boot-policy']))
    refuse('Refusing: --boot-policy must be v2, v3 or v4');
  if (out.serve !== undefined && out.serve !== 'true') refuse('Refusing: --serve must be true');
  if (out.serve === 'true' && !out['socket-dir']) refuse('PRACTICE_SIGNER_DIRECTORY_REQUIRED');
  return out;
}

/** `school --out <dir> --socket-dir <dir> --tenant <uuid> --school <uuid>`, each exactly once. */
export function parseSchoolArgs(input) {
  const options = {};
  for (let i = 0; i < input.length; i += 2) {
    if (!['--out', '--tenant', '--school', '--socket-dir'].includes(input[i]) || !input[i + 1] || options[input[i]]) refuse('PRACTICE_SCHOOL_ARGUMENT_REFUSED');
    options[input[i]] = input[i + 1];
  }
  if (!options['--out'] || !options['--socket-dir'] || !UUID.test(options['--tenant']) || !UUID.test(options['--school'])) refuse('PRACTICE_SCHOOL_SCOPE_INVALID');
  return options;
}
