import 'reflect-metadata';
import { Controller, Get } from '@nestjs/common';
import {
  discoverReleaseControllers,
  extractReleaseInventory,
} from './adr007-release-inventory.helper';
import { RELEASE_CATALOGUE_ENTRIES } from './release-catalogue.entries';
import {
  verifyReleaseBuild,
  type ReleaseBuildContract,
  type ReleaseBuildObservation,
} from './adr007-release-build.helper';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';
import { verifyExecutableReleaseBuild } from '../../scripts/adr007-release-build';
import { extractExecutableRegistrations } from './adr007-executable-registration.helper';

function fixture(): {
  contract: ReleaseBuildContract;
  observed: ReleaseBuildObservation;
} {
  const root: CatalogueEntry = {
    ...RELEASE_CATALOGUE_ENTRIES[0],
    dependencies: ['test.effect.child'],
  };
  const child: CatalogueEntry = {
    ...RELEASE_CATALOGUE_ENTRIES[0],
    catalogue_operation_id: 'test.effect.child',
    binding: 'job:test-child',
    operation_class: 'SCHEDULED_JOB',
    effect_class: 'ZERO_OR_ONE',
    effect_bound: undefined,
    idempotency: 'INTENT_ID',
    boot_route_kind: undefined,
    boot_rule: undefined,
  };
  const entries = [root, child];
  const ids = entries.map((e) => e.catalogue_operation_id);
  return {
    contract: { entries, allowlist: ids, artifactMembers: ['backend'] },
    observed: {
      compiled: entries.map((e) => ({
        binding: e.binding,
        artifact_member: e.artifact_member,
      })),
      router: [root.binding],
      discovery: ids,
      published: ids,
    },
  };
}

function check(f = fixture()): string[] {
  return verifyReleaseBuild(f.contract, f.observed);
}

describe('RELEASE-AUTH-AC-001 release artifact totality', () => {
  it('RELEASE-AUTH-AC-001 build extraction enumerates cron, queue and event registrations and refuses invented handlers', () => {
    class Worker {
      run(): void {}
    }
    const target = new Worker();
    const registrations = (['cron', 'queue', 'event'] as const).map((kind) => ({
      kind,
      name: 'independent',
      target,
      method: 'run',
    }));
    expect(extractExecutableRegistrations(registrations, 'backend')).toEqual(
      ['cron:independent', 'queue:independent', 'event:independent'].map(
        (binding) => ({
          binding,
          artifact_member: 'backend',
        }),
      ),
    );
    expect(() =>
      extractExecutableRegistrations(
        [{ ...registrations[0], method: 'invented' }],
        'backend',
      ),
    ).toThrow('MISSING_EXECUTABLE_REGISTRATION');
    const f = fixture();
    expect(
      verifyExecutableReleaseBuild(
        f.contract,
        [],
        registrations,
        f.observed,
        'backend',
      ).some((finding) => finding.startsWith('MISSING_MAPPING:')),
    ).toBe(true);
    expect(
      verifyExecutableReleaseBuild(
        f.contract,
        [],
        [],
        f.observed,
        'backend',
      ).some((finding) => finding.startsWith('COMPILED:MISSING:')),
    ).toBe(true);
    expect(
      extractExecutableRegistrations(
        [registrations[0], registrations[0]],
        'backend',
      ),
    ).toHaveLength(2);
    const entries = registrations.map(({ kind, name }) => ({
      ...f.contract.entries[1],
      binding: `${kind}:${name}`,
      catalogue_operation_id: `test.effect.${kind}`,
    }));
    const ids = entries.map((entry) => entry.catalogue_operation_id);
    expect(
      verifyExecutableReleaseBuild(
        { ...f.contract, entries, allowlist: ids },
        [],
        registrations,
        { router: [], discovery: ids, published: ids },
        'backend',
      ),
    ).toEqual([]);
  });
  it('RELEASE-AUTH-AC-001 independently extracts executable HTTP aliases and child registrations without deduplicating collisions', () => {
    @Controller('inventory')
    class InventoryController {
      @Get(['one', 'two'])
      read(): string {
        return 'ok';
      }
    }
    const controllers = discoverReleaseControllers([InventoryController]);
    const child = {
      binding: 'job:independent-child',
      artifact_member: 'backend',
    };
    expect(extractReleaseInventory(controllers, [child], 'backend')).toEqual([
      { binding: 'GET /api/v1/inventory/one', artifact_member: 'backend' },
      { binding: 'GET /api/v1/inventory/two', artifact_member: 'backend' },
      child,
    ]);
    expect(
      extractReleaseInventory(
        [...controllers, ...controllers],
        [child, child],
        'backend',
      ),
    ).toHaveLength(6);
    expect(() =>
      extractReleaseInventory(
        [],
        [{ ...child, binding: 'GET /forged' }],
        'backend',
      ),
    ).toThrow('HTTP_REGISTRATION_IN_NON_HTTP_INVENTORY');
  });
  it('RELEASE-AUTH-AC-001 rejects unknown semantic vocabulary and blank evidence', () => {
    for (const [field, value, defect] of [
      ['operation_class', 'UNKNOWN', 'INVALID_OPERATION_CLASS:'],
      ['idempotency', 'UNKNOWN', 'INVALID_IDEMPOTENCY:'],
      ['effect_time_revalidation', ['UNKNOWN'], 'INVALID_REVALIDATION:'],
      ['acceptance_ids', [''], 'INVALID_STRING_LIST:'],
      ['gates', [' '], 'INVALID_STRING_LIST:'],
    ] as const) {
      const f = fixture();
      Reflect.set(f.contract.entries[0], field, value);
      expect(check(f).some((s) => s.startsWith(defect))).toBe(true);
    }
  });
  it('RELEASE-AUTH-AC-001 accepts an exact HTTP and independently executable child inventory', () => {
    expect(check()).toEqual([]);
  });
  it('RELEASE-AUTH-AC-001 rejects a missing mapping and orphan metadata', () => {
    const f = fixture();
    f.contract.entries = f.contract.entries.slice(0, 1);
    expect(check(f).some((s) => s.startsWith('MISSING_MAPPING:'))).toBe(true);
    const orphan = fixture();
    orphan.observed.compiled = orphan.observed.compiled.slice(0, 1);
    expect(
      check(orphan).some((s) => s.startsWith('UNRECOGNIZED_BINDING:')),
    ).toBe(true);
  });
  it('RELEASE-AUTH-AC-001 rejects duplicates before any set deduplication', () => {
    const f = fixture();
    f.observed.compiled = [...f.observed.compiled, f.observed.compiled[0]];
    expect(check(f).some((s) => s.startsWith('COMPILED:DUPLICATE:'))).toBe(
      true,
    );
    f.contract.entries = [...f.contract.entries, f.contract.entries[0]];
    expect(check(f).some((s) => s.startsWith('DUPLICATE_ID:'))).toBe(true);
  });
  it('RELEASE-AUTH-AC-001 rejects aliases with changed dependencies, scope or evidence', () => {
    for (const mutation of [
      { dependencies: [] },
      { scope_kind: 'TENANT' as const },
      { acceptance_ids: ['different'] },
      { gates: ['different-authentication'] },
      { projection: 'different-input-output' },
    ]) {
      const f = fixture();
      const alias = {
        ...f.contract.entries[0],
        ...mutation,
        binding: 'GET /api/v1/alias',
      };
      f.contract.entries = [...f.contract.entries, alias];
      expect(check(f).some((s) => s.startsWith('ALIAS_CONTRACT_DIFFER:'))).toBe(
        true,
      );
    }
  });
  it('RELEASE-AUTH-AC-001 rejects missing evidence and unreleased child effects', () => {
    const f = fixture();
    f.contract.entries = [
      { ...f.contract.entries[0], acceptance_ids: [] },
      f.contract.entries[1],
    ];
    f.contract.allowlist = f.contract.allowlist.slice(0, 1);
    expect(check(f).some((s) => s.startsWith('INCOMPLETE_METADATA:'))).toBe(
      true,
    );
    expect(check(f).some((s) => s.startsWith('UNRELEASED_CHILD:'))).toBe(true);
  });
  it('RELEASE-AUTH-AC-001 rejects cycles, wrong artifact and unbounded children', () => {
    const f = fixture();
    f.contract.entries = [
      f.contract.entries[0],
      {
        ...f.contract.entries[1],
        dependencies: [f.contract.entries[0].catalogue_operation_id],
        artifact_member: 'forged-artifact',
        effect_class: 'BOUNDED_GRAPH',
      },
    ];
    for (const defect of [
      'CYCLIC_DEPENDENCY:',
      'WRONG_ARTIFACT:',
      'UNBOUNDED_EFFECT:',
    ]) {
      expect(check(f).some((s) => s.startsWith(defect))).toBe(true);
    }
  });
  it('RELEASE-AUTH-AC-001 rejects globally unreleased candidates on every surface', () => {
    for (const surface of ['router', 'discovery', 'published'] as const) {
      const f = fixture();
      f.observed[surface] = [
        ...f.observed[surface],
        'candidate.unreleased.operation',
      ];
      expect(
        check(f).some((s) => s.startsWith(`${surface.toUpperCase()}:EXTRA:`)),
      ).toBe(true);
    }
  });
  it('RELEASE-AUTH-AC-001 rejects identity substitution and invalid scope', () => {
    const f = fixture();
    f.contract.entries = [
      { ...f.contract.entries[0], catalogue_operation_id: 'request_id' },
      f.contract.entries[1],
    ];
    Reflect.set(f.contract.entries[0], 'scope_kind', 'CALLER_CHOSEN');
    expect(check(f).some((s) => s.startsWith('INVALID_SCOPE:'))).toBe(true);
    expect(check(f).some((s) => s.startsWith('INCOMPLETE_METADATA:'))).toBe(
      true,
    );
  });
});
