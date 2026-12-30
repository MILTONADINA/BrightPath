/**
 * The wave m catalogue fragment: literal entries, each naming a route the
 * built module serves and a row of the requirement register, none admitted.
 * The register lives outside backend/, so this runs on the host.
 */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Test } from '@nestjs/testing';
import { validateCatalogueEntry } from '../common/release-operation-catalogue.helper';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue/release-catalogue-admission.service';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { RELEASE_CATALOGUE_DIGEST } from '../release-catalogue/release-catalogue.tokens';
import { PrismaService } from '../prisma/prisma.service';
import {
  ASSIGNMENT_BINDINGS,
  FRAGMENT_PATH,
  fragmentEntries,
  PURPOSE_BINDINGS,
  waveRoutes,
} from '../disciplinary/wave-m-catalogue.spec-helper';

const register = new Map(
  readFileSync(
    join(
      __dirname,
      '..',
      '..',
      '..',
      'docs',
      'product',
      'PRODUCT_REQUIREMENT_REGISTER.csv',
    ),
    'utf8',
  )
    .split('\n')
    .slice(1)
    .map((line) => line.split(','))
    .map((cells) => [cells[3], cells[4]]),
);

const entries = fragmentEntries();

it('the wave m fragment exists', () => {
  expect(existsSync(FRAGMENT_PATH)).toBe(true);
});

it('holds one entry for each purpose-grant route and none for a route no row describes', () => {
  const served = waveRoutes().map((route) => route.binding);
  const listed = entries.map((entry) => entry.binding);
  expect([...listed].sort()).toEqual([...PURPOSE_BINDINGS].sort());
  for (const binding of listed) expect(served).toContain(binding);
  // "no row": served, described by no register row, so left unmapped.
  for (const binding of ASSIGNMENT_BINDINGS) {
    expect(served).toContain(binding);
    expect(listed).not.toContain(binding);
  }
});

it('cites a register row and that row own acceptance id in every entry', () => {
  expect(entries.length).toBeGreaterThan(0);
  for (const entry of entries) {
    expect(register.has(entry.requirement_id)).toBe(true);
    expect(entry.acceptance_ids).toEqual([register.get(entry.requirement_id)]);
  }
});

it('has complete entries with new identities and no boot rule', () => {
  expect(entries.length).toBeGreaterThan(0);
  for (const entry of entries) {
    expect(validateCatalogueEntry(entry)).toEqual([]);
    expect(entry.boot_rule).toBeUndefined();
    expect(entry.boot_route_kind).toBeUndefined();
    for (const committed of RELEASE_CATALOGUE_ENTRIES) {
      expect(committed.binding).not.toBe(entry.binding);
      expect(committed.catalogue_operation_id).not.toBe(
        entry.catalogue_operation_id,
      );
    }
  }
  expect(new Set(entries.map((e) => e.catalogue_operation_id)).size).toBe(
    entries.length,
  );
});

it('admits none of them', async () => {
  expect(entries.length).toBeGreaterThan(0);
  const module = await Test.createTestingModule({
    providers: [
      ReleaseCatalogueAdmissionService,
      { provide: PrismaService, useValue: {} },
      { provide: RELEASE_CATALOGUE_DIGEST, useValue: 'catalogue-digest' },
    ],
  }).compile();
  const admitted = await module
    .get(ReleaseCatalogueAdmissionService)
    .admittedOperationIds();
  for (const entry of entries)
    expect(admitted?.has(entry.catalogue_operation_id)).toBe(false);
});

it('is literal data the catalogue check could evaluate: type imports only', () => {
  const source = readFileSync(FRAGMENT_PATH, 'utf8');
  expect(source.match(/^import(?! type )/gm)).toBeNull();
  expect(source).not.toMatch(/\brequire\(/);
});
