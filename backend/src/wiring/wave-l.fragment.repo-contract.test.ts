import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Test } from '@nestjs/testing';
import {
  validateCatalogueEntry,
  type CatalogueEntry,
} from '../common/release-operation-catalogue.helper';
import { PrismaService } from '../prisma/prisma.service';
import { ReleaseCatalogueAdmissionService } from '../release-catalogue/release-catalogue-admission.service';
import { handlerBindings } from '../release-catalogue/release-catalogue-binding.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { RELEASE_CATALOGUE_DIGEST } from '../release-catalogue/release-catalogue.tokens';
import { loadFragment } from './wave-l.fragment.spec-helper';
import { WaveLWiringModule } from './wave-l.wiring.module';

/** AC5: whatever the wave l fragment lists must name a route the built module
 * serves and a register row, carry no boot rule and be admitted nowhere. */
const REGISTER = join(
  __dirname,
  '../../../docs/product/PRODUCT_REQUIREMENT_REGISTER.csv',
);

function registerRows(): Set<string> {
  return new Set(
    readFileSync(REGISTER, 'utf8')
      .split('\n')
      .map((line) => line.split(','))
      .filter((cells) => cells[2] === 'ATOMIC_REQUIREMENT')
      .map((cells) => cells[3]),
  );
}

function isClass(value: unknown): value is { prototype: object } {
  return typeof value === 'function';
}
/** Every binding of every controller reachable through the module's imports. */
function servedRoutes(root: unknown, seen = new Set<unknown>()): Set<string> {
  const routes = new Set<string>();
  if (!isClass(root) || seen.has(root)) return routes;
  seen.add(root);
  const controllers: unknown[] = Reflect.getMetadata('controllers', root) ?? [];
  for (const controller of controllers.filter(isClass))
    for (const name of Object.getOwnPropertyNames(controller.prototype)) {
      const handler: unknown = Object.getOwnPropertyDescriptor(
        controller.prototype,
        name,
      )?.value;
      for (const binding of handlerBindings(controller, handler))
        routes.add(binding);
    }
  const imports: unknown[] = Reflect.getMetadata('imports', root) ?? [];
  for (const imported of imports)
    for (const binding of servedRoutes(imported, seen)) routes.add(binding);
  return routes;
}

interface Facts {
  routes: ReadonlySet<string>;
  rows: ReadonlySet<string>;
  admitted: ReadonlySet<string>;
}
function violations(
  entries: readonly CatalogueEntry[],
  facts: Facts,
): string[] {
  return entries.flatMap((entry) =>
    [
      !facts.routes.has(entry.binding) && 'unserved route',
      !facts.rows.has(entry.requirement_id) && 'no register row',
      (entry.boot_rule ?? entry.boot_route_kind) !== undefined && 'boot rule',
      facts.admitted.has(entry.catalogue_operation_id) && 'admitted',
      validateCatalogueEntry(entry).length > 0 && 'incomplete metadata',
    ]
      .filter((found) => typeof found === 'string')
      .map((found) => `${entry.binding}: ${found}`),
  );
}

async function admittedNow(): Promise<ReadonlySet<string>> {
  const module = await Test.createTestingModule({
    providers: [
      ReleaseCatalogueAdmissionService,
      { provide: PrismaService, useValue: {} },
      { provide: RELEASE_CATALOGUE_DIGEST, useValue: 'wave-l-contract' },
    ],
  }).compile();
  const admitted = await module
    .get(ReleaseCatalogueAdmissionService)
    .admittedOperationIds();
  await module.close();
  if (!admitted) throw new Error('admission is unreadable');
  return admitted;
}

describe('wave l release catalogue fragment', () => {
  let facts: Facts;
  beforeAll(async () => {
    facts = {
      routes: servedRoutes(WaveLWiringModule),
      rows: registerRows(),
      admitted: await admittedNow(),
    };
  });

  it('exists and every entry it lists holds against routes, register and admission', () => {
    const entries = loadFragment();
    expect(entries).not.toBeNull();
    expect(violations(entries ?? [], facts)).toEqual([]);
    // Nothing the compiled catalogue already lists is listed a second time.
    const compiled = new Set(RELEASE_CATALOGUE_ENTRIES.map((e) => e.binding));
    expect((entries ?? []).filter((e) => compiled.has(e.binding))).toEqual([]);
  });

  it('reports a planted entry that names no route, no row, a boot rule and an admitted id', () => {
    const [template] = RELEASE_CATALOGUE_ENTRIES;
    const route = 'GET /api/v1/platform/audit-logs';
    expect(facts.routes).toContain(route);
    expect(facts.rows).toContain('BP-AUDIT-SEARCH-001');
    const sound: CatalogueEntry = {
      ...template,
      binding: route,
      requirement_id: 'BP-AUDIT-SEARCH-001',
      catalogue_operation_id: 'planted.wave-l.sound',
      boot_rule: undefined,
      boot_route_kind: undefined,
    };
    const bad: CatalogueEntry = {
      ...sound,
      binding: 'GET /api/v1/platform/no-such-route',
      requirement_id: 'BP-NO-SUCH-ROW-001',
      boot_rule: 'TCB_ONLY',
      catalogue_operation_id: 'planted.wave-l.admitted',
    };
    const found = violations([bad], {
      ...facts,
      admitted: new Set(['planted.wave-l.admitted']),
    });
    for (const reason of [
      'unserved route',
      'no register row',
      'boot rule',
      'admitted',
    ])
      expect(found).toContain(`${bad.binding}: ${reason}`);
    expect(
      violations([sound], facts).filter(
        (line) => !line.endsWith('incomplete metadata'),
      ),
    ).toEqual([]);
  });
});
