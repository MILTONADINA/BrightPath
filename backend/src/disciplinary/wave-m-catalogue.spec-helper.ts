/**
 * The wave m catalogue fragment and routes. The fragment is read by path so a
 * missing file is a failed assertion in the specs, not a load error. It lives
 * in this module because it imports the conduct controllers, and nothing
 * outside the module reaches into it (FR-021).
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import { compiledRoutesOf } from '../common/testing/app-module-routes.spec-helper';
import { ConductAuthorityController } from './conduct/conduct-authority.controller';
import { ConductSafetyAssignmentController } from './conduct/conduct-safety-assignment.controller';
import { WaveMWiringModule } from '../wiring/wave-m.wiring.module';

export const FRAGMENT_PATH = join(
  __dirname,
  '..',
  'release-catalogue',
  'fragments',
  'wave-m.entries.ts',
);

export function fragmentEntries(): readonly CatalogueEntry[] {
  return existsSync(FRAGMENT_PATH)
    ? jest.requireActual<{ WAVE_M_CATALOGUE_ENTRIES: CatalogueEntry[] }>(
        FRAGMENT_PATH,
      ).WAVE_M_CATALOGUE_ENTRIES
    : [];
}

const AUTHORITY = '/api/v1/disciplinary/conduct';
export const PURPOSE_BINDINGS = [
  `POST ${AUTHORITY}/purpose-grants`,
  `POST ${AUTHORITY}/purpose-grants/:id/renewals`,
  `POST ${AUTHORITY}/purpose-grants/:id/withdrawals`,
];
export const ASSIGNMENT_BINDINGS = [
  `POST ${AUTHORITY}/safety-assignments`,
  `POST ${AUTHORITY}/safety-assignments/:id/reinstatements`,
  `POST ${AUTHORITY}/safety-assignments/:id/revocations`,
];

/** The authority routes the built aggregate module serves. */
export function waveRoutes() {
  const controllers: unknown[] = [
    ConductAuthorityController,
    ConductSafetyAssignmentController,
  ];
  return compiledRoutesOf(WaveMWiringModule).filter((route) =>
    controllers.includes(route.controller),
  );
}
