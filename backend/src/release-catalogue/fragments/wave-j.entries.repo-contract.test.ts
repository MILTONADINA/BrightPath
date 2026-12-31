import 'reflect-metadata';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Test } from '@nestjs/testing';
import type { CatalogueEntry } from '../../common/release-operation-catalogue.helper';
import { compiledRoutesOf } from '../../common/testing/app-module-routes.spec-helper';
import { isAdmissionsRowAdmitted } from '../../admissions/admissions-release-profile';
import { WaveJWiringModule } from '../../wiring/wave-j.wiring.module';
import { PrismaService } from '../../prisma/prisma.service';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue-gate.helper';
import {
  reachableIds,
  releaseLists,
} from '../release-catalogue-excluded-family.helper';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue-admission.service';
import { RELEASE_CATALOGUE_DIGEST } from '../release-catalogue.tokens';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';

// Wave j release fragment: every entry names a route the built module serves and
// a requirement register row, carries no boot_rule and is not admitted.

const register = readFileSync(
  join(__dirname, '../../../../docs/product/PRODUCT_REQUIREMENT_REGISTER.csv'),
  'utf8',
);
const rows = new Set(register.split('\n').map((line) => line.split(',')[3]));

// Loads a module in its own process and lists what it requires while loading.
// Type imports are erased before that, so only runtime imports are listed.
const RECORD_REQUIRES = `
require('ts-node/register/transpile-only');
const Module = require('node:module');
const target = require.resolve(process.argv[1]);
const seen = [];
const load = Module._load;
Module._load = function (request, parent, isMain) {
  if (parent && parent.filename === target) seen.push(request);
  return load.apply(this, [request, parent, isMain]);
};
require(target);
process.stdout.write(JSON.stringify(seen));
`;

const runtimeImportsOf = (modulePath: string): unknown =>
  JSON.parse(
    execFileSync(process.execPath, ['-e', RECORD_REQUIRES, modulePath], {
      cwd: join(__dirname, '../../..'),
      encoding: 'utf8',
    }),
  );

const fragment = (): readonly CatalogueEntry[] =>
  jest.requireActual<typeof import('./wave-j.entries')>('./wave-j.entries')
    .WAVE_J_CATALOGUE_ENTRIES;

/** What the running application reads as admitted; no store is consulted. */
async function admittedNow(): Promise<ReadonlySet<string>> {
  const moduleRef = await Test.createTestingModule({
    providers: [
      ReleaseCatalogueAdmissionService,
      { provide: PrismaService, useValue: {} },
      { provide: RELEASE_CATALOGUE_DIGEST, useValue: 'digest' },
    ],
  }).compile();
  const admitted = await moduleRef
    .get(ReleaseCatalogueAdmissionService)
    .admittedOperationIds();
  await moduleRef.close();
  return admitted ?? new Set();
}

function defects(
  entries: readonly CatalogueEntry[],
  admitted: ReadonlySet<string>,
): string[] {
  const served = new Set(
    compiledRoutesOf(WaveJWiringModule).map((route) => route.binding),
  );
  return entries.flatMap((entry) => {
    const id = entry.catalogue_operation_id;
    const found: string[] = [];
    if (!served.has(entry.binding)) found.push(`${id}: route not served`);
    if (!rows.has(entry.requirement_id)) found.push(`${id}: no register row`);
    if (entry.boot_rule !== undefined) found.push(`${id}: boot_rule`);
    if (admitted.has(id) || isAdmissionsRowAdmitted(entry.requirement_id))
      found.push(`${id}: admitted`);
    return found;
  });
}

it('loads the fragment and finds no defect in any entry', async () => {
  expect(rows.has('BP-ADMISSION-CAPACITY-RESERVE-001')).toBe(true);
  expect(defects(fragment(), await admittedNow())).toEqual([]);
});

// FR-026: each policy route carries one catalogue entry that no profile
// admits; the fragment itself stays empty.
const POLICY_ROUTES = [
  'capacity',
  'evidence-criteria',
  'expiry-policy',
  'offer-terms',
].flatMap((family) => {
  const base = `/api/v1/admissions/schools/:organizationId/${family}`;
  return [
    `GET ${base}/records`,
    `POST ${base}/publications`,
    `POST ${base}/records`,
  ];
});

it('serves the twelve policy routes, each catalogued once and admitted by nothing', async () => {
  const served = compiledRoutesOf(WaveJWiringModule).map((r) => r.binding);
  expect(served.sort()).toEqual([...POLICY_ROUTES].sort());
  expect(fragment()).toEqual([]);
  const entries = RELEASE_CATALOGUE_ENTRIES.filter((entry) =>
    POLICY_ROUTES.includes(entry.binding),
  );
  expect(entries.map((entry) => entry.binding).sort()).toEqual(
    [...POLICY_ROUTES].sort(),
  );
  const admitted = await admittedNow();
  expect(defects(entries, admitted)).toEqual([]);
  const reachable = reachableIds(RELEASE_CATALOGUE_ENTRIES, releaseLists());
  const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);
  for (const entry of entries) {
    expect(reachable.has(entry.catalogue_operation_id)).toBe(false);
    expect(
      decideCatalogueGate({ binding: entry.binding, index, admitted }),
    ).toMatchObject({ allow: false, code: 'RELEASE.OPERATION.DISABLED' });
  }
});

it('loads with no runtime import, so the catalogue checker could evaluate it', () => {
  expect(runtimeImportsOf(join(__dirname, 'wave-j.entries.ts'))).toEqual([]);
});

it('would see a planted runtime import', () => {
  const directory = mkdtempSync(join(tmpdir(), 'wave-j-entries-'));
  try {
    const planted = join(directory, 'planted.js');
    writeFileSync(planted, "require('node:path');\n");
    expect(runtimeImportsOf(planted)).toEqual(['node:path']);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

it('reports a planted entry: unserved, unknown row, boot rule, admitted', () => {
  const planted: CatalogueEntry = {
    ...RELEASE_CATALOGUE_ENTRIES[0],
    catalogue_operation_id: 'admissions.wave_j.planted',
    binding: 'POST /api/v1/wave-j-planted',
    requirement_id: 'BP-NOT-A-ROW-001',
    boot_rule: 'PROBE_NO_TENANT_DATA',
  };
  const id = 'admissions.wave_j.planted';
  expect(defects([planted], new Set([id]))).toEqual([
    `${id}: route not served`,
    `${id}: no register row`,
    `${id}: boot_rule`,
    `${id}: admitted`,
  ]);
});
