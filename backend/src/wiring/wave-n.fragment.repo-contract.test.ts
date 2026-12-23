import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import { moduleControllers } from '../common/testing/feature-route-dto-census.spec-helper';
import { ProgressionPolicyModule } from '../learner-membership/progression-policy.module';
import { requestBinding } from '../release-catalogue/release-catalogue-binding.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import { PRODUCTION_ADMISSION_ACCEPTED } from '../release-control/release-control-runtime.helper';
import { evaluateWithoutRuntimeImports } from './wave-n.proof.spec-helper';

/**
 * The wave's release catalogue fragment: every entry names a route the built
 * module serves and a requirement register row, and admits nothing. A route no
 * register row describes is named as such and gets no entry.
 */
const repo = join(__dirname, '..', '..', '..');
const fragmentPath = join(
  __dirname,
  '../release-catalogue/fragments/wave-n.entries',
);

interface Fragment {
  WAVE_N_RELEASE_CATALOGUE_ENTRIES: readonly CatalogueEntry[];
  WAVE_N_ROUTES_WITHOUT_REGISTER_ROW: readonly string[];
}

function fragment(): Fragment {
  expect(existsSync(`${fragmentPath}.ts`)).toBe(true);
  return jest.requireActual<Fragment>(fragmentPath);
}

function servedBindings(): string[] {
  return moduleControllers(ProgressionPolicyModule)
    .flatMap((controller) =>
      Object.getOwnPropertyNames(controller.prototype)
        .filter((name) => name !== 'constructor')
        .map((name) => {
          const handler: unknown = Object.getOwnPropertyDescriptor(
            controller.prototype,
            name,
          )?.value;
          if (typeof handler !== 'function') return undefined;
          return requestBinding(controller, handler, undefined);
        }),
    )
    .filter((binding): binding is string => typeof binding === 'string')
    .sort();
}

/** The fourth column; the three before it never hold a comma. */
const registerRows = (): ReadonlySet<string> =>
  new Set(
    readFileSync(
      join(repo, 'docs/product/PRODUCT_REQUIREMENT_REGISTER.csv'),
      'utf8',
    )
      .split('\n')
      .slice(1)
      .map((line) => line.split(',')[3]),
  );

function entryFindings(entries: readonly CatalogueEntry[]): string[] {
  const served = servedBindings();
  const rows = registerRows();
  return entries.flatMap((entry) => [
    ...(served.includes(entry.binding)
      ? []
      : [`${entry.binding}: not a served route`]),
    ...(rows.has(entry.requirement_id)
      ? []
      : [`${entry.binding}: no register row ${entry.requirement_id}`]),
    ...(entry.boot_rule === undefined && entry.boot_route_kind === undefined
      ? []
      : [`${entry.binding}: carries a boot rule`]),
    ...(RELEASE_CATALOGUE_ENTRIES.some(
      (compiled) =>
        compiled.binding === entry.binding ||
        compiled.catalogue_operation_id === entry.catalogue_operation_id,
    )
      ? [`${entry.binding}: already in the compiled catalogue`]
      : []),
  ]);
}

describe('wave n release catalogue fragment', () => {
  it('accounts for each served policy route exactly once, as an entry or as "no row"', () => {
    const wave = fragment();
    const listed = [
      ...wave.WAVE_N_RELEASE_CATALOGUE_ENTRIES.map((entry) => entry.binding),
      ...wave.WAVE_N_ROUTES_WITHOUT_REGISTER_ROW,
    ].sort();
    expect(servedBindings()).toHaveLength(4);
    expect(listed).toEqual(servedBindings());
  });

  it('holds only entries with a served route and a register row, no boot rule, nothing admitted', () => {
    const wave = fragment();
    expect(entryFindings(wave.WAVE_N_RELEASE_CATALOGUE_ENTRIES)).toEqual([]);
    expect(PRODUCTION_ADMISSION_ACCEPTED).toBe(false);
  });

  it('would report an entry that breaks each of those rules', () => {
    const boot = RELEASE_CATALOGUE_ENTRIES.find(
      (entry) => entry.boot_rule !== undefined,
    );
    if (!boot) throw new Error('no boot entry to plant');
    const findings = entryFindings([
      {
        ...boot,
        binding: 'POST /api/v1/not-served',
        requirement_id: 'BP-NOT-A-ROW-001',
      },
    ]);
    expect(findings).toEqual([
      'POST /api/v1/not-served: not a served route',
      'POST /api/v1/not-served: no register row BP-NOT-A-ROW-001',
      'POST /api/v1/not-served: carries a boot rule',
      'POST /api/v1/not-served: already in the compiled catalogue',
    ]);
  });

  it('evaluates with no runtime import, so the catalogue checker can evaluate it', () => {
    const wave = fragment();
    expect(
      evaluateWithoutRuntimeImports(readFileSync(`${fragmentPath}.ts`, 'utf8')),
    ).toEqual({ ...wave });
  });

  it('would refuse a source that imports code at run time', () => {
    expect(() =>
      evaluateWithoutRuntimeImports(
        "import { join } from 'node:path';\nexport const at = join('a', 'b');",
      ),
    ).toThrow('runtime import refused: node:path');
  });
});
