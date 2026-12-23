import 'reflect-metadata';
import { Controller, Global, Module, Post } from '@nestjs/common';
import { ContextIdFactory } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { AuditService } from '../audit/audit.service';
import { PrismaModule } from '../prisma/prisma.module';
import { PrismaService } from '../prisma/prisma.service';
import {
  NAMED_APPROVER,
  NamedApproverService,
} from '../approver-grants/named-approver.service';
import { AdmissionsPolicyPublicationService } from '../admissions/admissions-policy-publication.service';
import { AdmissionsPublicationAuthorshipService } from '../admissions/admissions-publication-authorship.service';
import { ADMISSIONS_PUBLICATION_OPERATIONS } from '../common/capabilities/admissions.capabilities';
import { PRINCIPAL_OPERATION_METADATA } from '../common/capabilities/principal-capabilities.capabilities';
import { assertCataloguedOperations } from '../auth/principal-capabilities.helper';
import {
  compiledRoutesOf,
  loadAppModule,
} from '../common/testing/app-module-routes.spec-helper';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue/release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue/release-catalogue.entries';
import type { CatalogueEntry } from '../common/release-operation-catalogue.helper';

// Wave j (J118, J119, J120): the aggregate compiles with its real providers,
// the application imports it, and its routes are exactly the policy set-up ones,
// each refused by the release catalogue.

const OPERATIONS = Object.keys(ADMISSIONS_PUBLICATION_OPERATIONS);
const aggregate = () =>
  jest.requireActual<typeof import('./wave-j.wiring.module')>(
    './wave-j.wiring.module',
  ).WaveJWiringModule;

@Global()
@Module({
  imports: [PrismaModule],
  providers: [AuditService],
  exports: [AuditService],
})
class RealAuditModule {}

async function built() {
  const moduleRef = await Test.createTestingModule({
    imports: [RealAuditModule, aggregate()],
  })
    .overrideProvider(PrismaService)
    .useValue({})
    .compile();
  await moduleRef.init();
  return moduleRef;
}

it('AppModule imports the wave j aggregate', () => {
  expect(Reflect.getMetadata('imports', loadAppModule())).toContain(
    aggregate(),
  );
});

it('composes the publisher operations into the shared grant metadata registry', async () => {
  for (const id of OPERATIONS)
    expect(PRINCIPAL_OPERATION_METADATA[id]).toBeUndefined();
  const moduleRef = await built();
  for (const id of OPERATIONS) {
    expect(PRINCIPAL_OPERATION_METADATA[id]).toEqual(
      ADMISSIONS_PUBLICATION_OPERATIONS[id],
    );
    // Not delegable: the generic grant issuer can never pass publishing on.
    expect(PRINCIPAL_OPERATION_METADATA[id]?.delegable).toBe(false);
  }
  expect(() => assertCataloguedOperations(OPERATIONS)).not.toThrow();
  await moduleRef.close();
});

it('refuses to replace different metadata already registered for an operation', () => {
  const { composeWaveJGrantMetadata } = jest.requireActual<
    typeof import('./wave-j.grant-metadata')
  >('./wave-j.grant-metadata');
  const [id] = OPERATIONS;
  const other = { ...ADMISSIONS_PUBLICATION_OPERATIONS[id], delegable: true };
  expect(() => composeWaveJGrantMetadata({ [id]: other })).toThrow(id);
  const registry = {};
  composeWaveJGrantMetadata(registry);
  composeWaveJGrantMetadata(registry);
  expect(Object.keys(registry)).toEqual(OPERATIONS);
});

it('compiles with its real providers and resolves them for a request', async () => {
  const moduleRef = await built();
  const context = ContextIdFactory.create();
  moduleRef.registerRequestByContextId({ user: {} }, context);
  const loose = { strict: false };
  for (const token of [
    AdmissionsPolicyPublicationService,
    AdmissionsPublicationAuthorshipService,
    NamedApproverService,
  ])
    expect(await moduleRef.resolve(token, context, loose)).toBeInstanceOf(
      token,
    );
  expect(
    await moduleRef.resolve(NAMED_APPROVER, context, loose),
  ).toBeInstanceOf(NamedApproverService);
  await moduleRef.close();
});

describe('release-restricted runtime (FR-017, FR-024)', () => {
  const refused = (
    binding: string,
    entries: readonly CatalogueEntry[],
    admitted: ReadonlySet<string> = new Set(),
  ) =>
    !decideCatalogueGate({
      binding,
      index: buildGateIndex(entries),
      admitted,
    }).allow;

  it('mounts only the policy set-up routes, each refused by the catalogue', () => {
    const routes = compiledRoutesOf(aggregate()).map((route) => route.binding);
    expect(routes.sort()).toEqual(
      ['evidence-criteria', 'offer-terms', 'expiry-policy', 'capacity']
        .flatMap((family) => {
          const base = `/api/v1/admissions/schools/:organizationId/${family}`;
          return [
            `GET ${base}/records`,
            `POST ${base}/records`,
            `POST ${base}/publications`,
          ];
        })
        .sort(),
    );
    expect(
      routes.filter((b) => !refused(b, RELEASE_CATALOGUE_ENTRIES)),
    ).toEqual([]);
  });

  it('would find a planted route, and a planted admitted entry would open it', () => {
    @Controller('wave-j-planted')
    class PlantedController {
      @Post()
      publish() {
        return null;
      }
    }
    @Module({ controllers: [PlantedController] })
    class PlantedModule {}
    const [route] = compiledRoutesOf(PlantedModule);
    expect(route.binding).toBe('POST /api/v1/wave-j-planted');
    expect(refused(route.binding, RELEASE_CATALOGUE_ENTRIES)).toBe(true);
    const planted: CatalogueEntry = {
      ...RELEASE_CATALOGUE_ENTRIES.filter(
        (entry) => !entry.boot_rule && !entry.scheduled_control_plane,
      )[0],
      binding: route.binding,
      catalogue_operation_id: 'admissions.wave_j.planted',
      deny_only: undefined,
    };
    expect(
      refused(route.binding, [planted], new Set(['admissions.wave_j.planted'])),
    ).toBe(false);
  });
});
