import { createHash } from 'node:crypto';
import { OPERATION_CATALOGUE_SOURCE } from './operation-catalogue.generated';
import {
  OperationCatalogueError,
  httpCatalogueOperationId,
  lookupHttpOperation,
  operationCatalogue,
  parseOperationCatalogue,
} from './operation-catalogue';
import { RETIRED_OPERATION_IDS } from './retired-operation-ids';
import { double } from '../../test/support/test-double';

/** INV-AUTHZ-031: the runtime reads exactly the generated, total catalogue. */
describe('operation catalogue (INV-AUTHZ-031)', () => {
  const healthy = () =>
    JSON.parse(OPERATION_CATALOGUE_SOURCE) as {
      counts: Record<string, number>;
      retired: string[];
      entries: Array<Record<string, unknown>>;
      [key: string]: unknown;
    };
  const reject = (mutate: (value: ReturnType<typeof healthy>) => void) => {
    const value = healthy();
    mutate(value);
    return () => parseOperationCatalogue(JSON.stringify(value));
  };

  it('parses the committed generated catalogue with every entry DISABLED by default', () => {
    const catalogue = operationCatalogue();
    const raw = healthy();

    expect(catalogue.defaultAvailability).toBe('DISABLED');
    expect(catalogue.entries.size).toBe(raw.counts.total);
    expect(catalogue.counts.http).toBeGreaterThanOrEqual(1500);
    expect(catalogue.counts.edge).toBeGreaterThanOrEqual(60);
    expect(catalogue.digest).toBe(
      `sha256:${createHash('sha256').update(OPERATION_CATALOGUE_SOURCE).digest('hex')}`,
    );
    expect(operationCatalogue()).toBe(catalogue);
  });

  it('records the two release probes and the queue graph exactly', () => {
    const catalogue = operationCatalogue();
    const probes = [...catalogue.entries.values()].filter(
      (entry) => entry.auth === 'RELEASE_PROBE',
    );
    expect(probes.map((entry) => entry.id).sort()).toEqual([
      'http.HealthController.getDetailedHealth',
      'http.HealthController.getHealth',
    ]);
    const drain = catalogue.entries.get('http.JobQueueController.drain');
    expect(drain?.children.length).toBeGreaterThanOrEqual(8);
    expect(drain?.children.every((child) => child.startsWith('queue.'))).toBe(
      true,
    );
  });

  it('keeps the retired ledger and the catalogue in agreement', () => {
    expect([...operationCatalogue().retired].sort()).toEqual(
      [...RETIRED_OPERATION_IDS].sort(),
    );
  });

  it('finds an HTTP handler by controller class and method name only', () => {
    const catalogue = operationCatalogue();
    expect(httpCatalogueOperationId('HealthController', 'getHealth')).toBe(
      'http.HealthController.getHealth',
    );
    expect(
      lookupHttpOperation(catalogue, 'HealthController', 'getHealth')?.kind,
    ).toBe('HTTP_ROUTE');
    expect(
      lookupHttpOperation(catalogue, 'HealthController', 'notARoute'),
    ).toBeUndefined();
    // A non-HTTP node is never returned for an HTTP lookup.
    expect(
      lookupHttpOperation(catalogue, 'internal', 'jobs.drain'),
    ).toBeUndefined();
    expect(lookupHttpOperation(catalogue, '', '')).toBeUndefined();
  });

  it.each([
    ['invalid JSON', () => parseOperationCatalogue('{')],
    ['a non-object root', () => parseOperationCatalogue('[]')],
    [
      'an unknown top-level field',
      reject((value) => {
        value.extra = true;
      }),
    ],
    [
      'a wrong schema',
      reject((value) => {
        value.schema = 'brightpath.operation-catalogue/v0';
      }),
    ],
    [
      'a non-DISABLED default availability',
      reject((value) => {
        value.default_availability = 'ENABLED';
      }),
    ],
    [
      'a duplicate identifier',
      reject((value) => {
        // Counts are adjusted too, so only the duplicate check can refuse it.
        const http = value.entries.find((entry) => entry.kind === 'HTTP_ROUTE');
        value.entries.push({ ...http });
        value.counts.http += 1;
        value.counts.total += 1;
      }),
    ],
    [
      'an unknown entry field',
      reject((value) => {
        value.entries[0].enabled = true;
      }),
    ],
    [
      'an unknown kind',
      reject((value) => {
        value.entries[0].kind = 'WEBHOOK';
      }),
    ],
    [
      'an unknown authentication class',
      reject((value) => {
        value.entries[0].auth = 'ANYONE';
      }),
    ],
    [
      'an identifier that does not match its kind',
      reject((value) => {
        const http = value.entries.find((entry) => entry.kind === 'HTTP_ROUTE');
        if (http) http.id = 'edge.not-http';
      }),
    ],
    [
      'a child that is not catalogued',
      reject((value) => {
        value.entries[0].children = ['http.Ghost.handler'];
      }),
    ],
    [
      'malformed bindings',
      reject((value) => {
        value.entries[0].bindings = [['GET']];
      }),
    ],
    [
      'counts that disagree with the entries',
      reject((value) => {
        value.counts.http += 1;
      }),
    ],
    [
      'counts that are not an object',
      reject((value) => {
        value.counts = double<Record<string, number>>([]);
      }),
    ],
    [
      'counts with an undeclared kind',
      reject((value) => {
        value.counts.webhook = 0;
      }),
    ],
    [
      'a retired identifier that is still catalogued',
      reject((value) => {
        value.retired = [String(value.entries[0].id)];
      }),
    ],
    [
      'a non-boolean published flag',
      reject((value) => {
        value.entries[0].published = 'yes';
      }),
    ],
    [
      'a non-string guard',
      reject((value) => {
        value.entries[0].guards = [1];
      }),
    ],
    [
      'an invalid throttle value',
      reject((value) => {
        value.entries[0].throttle = 'NEVER';
      }),
    ],
    [
      'a non-array entries field',
      reject((value) => {
        value.entries = double<Array<Record<string, unknown>>>({});
      }),
    ],
    [
      'a non-array retired field',
      reject((value) => {
        value.retired = double<string[]>('none');
      }),
    ],
  ])('rejects %s', (_label, run) => {
    expect(run).toThrow(OperationCatalogueError);
  });
});
