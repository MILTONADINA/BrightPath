import { RequestMethod, type Type } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { Reflector } from '@nestjs/core';
import { ExecutionContextHost } from '@nestjs/core/helpers/execution-context-host';
import { DURABLE_MUTATION_KEY } from '../../common/durable-process/durable-mutation.decorator';
import { ReleaseAdmissionGuard } from '../../common/guards/release-admission.guard';
import { validateCatalogueEntry } from '../../common/release-operation-catalogue.helper';
import { ProviderContractSourcesController } from '../../integrations/provider-contract-sources.controller';
import { VideoEvidenceSourcesController } from '../../integrations/video-evidence-sources.controller';
import {
  buildGateIndex,
  decideCatalogueGate,
} from '../release-catalogue-gate.helper';
import { RELEASE_CATALOGUE_ENTRIES } from '../release-catalogue.entries';
import { B1229_INTEGRATIONS_CATALOGUE_ENTRIES as ROWS } from './b1229-integrations.entries';

/** J138 and J192: catalogued DISABLED, one row per route. */
jest.setTimeout(120_000);

const handlers = ['stage', 'read', 'decide', 'publish'] as const;
const controllers = [
  ProviderContractSourcesController,
  VideoEvidenceSourcesController,
] as const;
function handler(controller: Type<unknown>, name: string) {
  const found: unknown = Reflect.get(controller.prototype as object, name);
  if (typeof found !== 'function') throw new Error(`no handler ${name}`);
  return found as () => unknown;
}
const routes = controllers.flatMap((controller) =>
  handlers.map((name) => {
    const fn = handler(controller, name);
    const prefix: string = Reflect.getMetadata(PATH_METADATA, controller);
    const path: string = Reflect.getMetadata(PATH_METADATA, fn);
    const method: number = Reflect.getMetadata(METHOD_METADATA, fn);
    const route = path === '/' ? prefix : `${prefix}/${path}`;
    return {
      controller,
      name,
      fn,
      binding: `${RequestMethod[method]} /api/v1/${route}`,
    };
  }),
);

function admit(controller: Type<unknown>, fn: () => unknown) {
  const context = new ExecutionContextHost(
    [{ method: 'GET' }, {}],
    controller,
    fn,
  );
  context.setType('http');
  return () => new ReleaseAdmissionGuard(new Reflector()).canActivate(context);
}

describe('the governed source catalogue rows (J138, J192)', () => {
  const nodeEnv = process.env.NODE_ENV;
  beforeEach(() => {
    process.env.NODE_ENV = 'production';
  });
  afterEach(() => {
    process.env.NODE_ENV = nodeEnv;
  });

  it('holds one row per route and is copied into the compiled catalogue', () => {
    expect(ROWS.map((row) => row.binding)).toEqual(
      routes.map((route) => route.binding),
    );
    const ids = new Set(ROWS.map((row) => row.catalogue_operation_id));
    expect(
      RELEASE_CATALOGUE_ENTRIES.filter((entry) =>
        ids.has(entry.catalogue_operation_id),
      ),
    ).toEqual(ROWS);
    expect(ROWS.flatMap((row) => validateCatalogueEntry(row))).toEqual([]);
  });

  it('uses the durable mutation id of each write as its row id', () => {
    routes.forEach((route, index) => {
      const declared: unknown = Reflect.getMetadata(
        DURABLE_MUTATION_KEY,
        route.fn,
      );
      expect(declared).toEqual(
        route.name === 'read'
          ? undefined
          : expect.objectContaining({
              catalogueOperationId: ROWS[index].catalogue_operation_id,
            }),
      );
    });
  });

  it('refuses every route in a release-restricted runtime', () => {
    const index = buildGateIndex(RELEASE_CATALOGUE_ENTRIES);
    for (const route of routes) {
      expect(
        decideCatalogueGate({
          binding: route.binding,
          index,
          admitted: new Set<string>(),
        }),
      ).toMatchObject({ allow: false, code: 'RELEASE.OPERATION.DISABLED' });
      expect(admit(route.controller, route.fn)).toThrow();
    }
  });
});
