// Exact archived launch-base verification, without changing branches or reading secrets.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../', import.meta.url));
const base = '61f76c7407';
const artifactRoot = join(homedir(), '.hermes/cache/scratch');
const scratch = mkdtempSync(join(artifactRoot, 'tertiary-store-r7-base-'));
const mode = process.argv[2];
assert.ok(mode === 'coverage' || mode === 'inventory');
const roots = mode === 'coverage' ? [
  'backend/src', 'backend/test/support', 'backend/package.json', 'backend/tsconfig.json',
] : [
  'backend/src','supabase/functions','apps/portal/src','apps/portal/functions',
  'apps/portal/public','apps/marketing','packages/shared/src','apps/flutter/lib',
];
const paths = execFileSync('git', ['ls-tree','-r','--name-only',base,'--',...roots],
  {cwd:root,encoding:'utf8',maxBuffer:8*1024*1024}).trim().split('\n')
  .filter(path => (mode === 'coverage' || /\.(?:[cm]?[jt]sx?|dart)$/.test(path)) && !path.split('/').some(part=>part.startsWith('.env')));
if(mode === 'inventory') paths.push('scripts/security-inventories.mjs','scripts/lib/security-inventory-scan.mjs',
  'scripts/lib/outbound-site-census.mjs','docs/security/inventories/crypto-inventory.json','docs/security/inventories/egress-inventory.json');
for(let i=0;i<paths.length;i+=300) {
  const archive = execFileSync('git',['archive',base,'--',...paths.slice(i,i+300)],{cwd:root,maxBuffer:64*1024*1024});
  execFileSync('tar',['-x','-C',scratch],{input:archive});
}
if(mode === 'coverage') {
  symlinkSync(join(root,'backend/node_modules'),join(scratch,'backend/node_modules'),'dir');
  const output = join(artifactRoot,'tertiary-store-r7-base-coverage');
  const args=[join(root,'backend/node_modules/jest/bin/jest.js'),'src/tertiary-attendance','--maxWorkers=2',
    '--testRegex=.*\\.(spec|repo-contract\\.test)\\.ts$','--coverage',`--coverageDirectory=${output}`,
    '--coverageReporters=json','--coverageReporters=text-summary',
    '--collectCoverageFrom=tertiary-attendance/**/*.ts','--collectCoverageFrom=!**/*.spec.ts',
    '--collectCoverageFrom=!**/*.spec-helper.ts','--collectCoverageFrom=!**/*.d.ts','--coverageThreshold={}'];
  console.log(`BASE_COMMAND cwd=${join(scratch,'backend')} node ${args.join(' ')}`);
  const result=spawnSync(process.execPath,args,{cwd:join(scratch,'backend'),encoding:'utf8',timeout:240000,maxBuffer:8*1024*1024});
  process.stdout.write(result.stdout); process.stdout.write(result.stderr);
  assert.equal(result.status,0);
  console.log('PASS round7 launch-base module coverage');
} else {
  const result=spawnSync(process.execPath,['scripts/security-inventories.mjs','--check'],{cwd:scratch,encoding:'utf8',timeout:180000});
  process.stdout.write(result.stdout); process.stdout.write(result.stderr);
  assert.equal(result.status,1);
  assert.match(result.stderr,/docs\/security\/inventories\/crypto-inventory\.json is stale: run node scripts\/security-inventories\.mjs --write/);
  assert.equal(execFileSync('git',['diff','--name-only',base,'--','docs/security/inventories'],{cwd:root,encoding:'utf8'}),'');
  console.log('INHERITED identical crypto-inventory stale failure on launch base 61f76c7407; inventory paths unchanged');
}
