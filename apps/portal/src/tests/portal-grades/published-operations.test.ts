/**
 * PG-90-1: every request a grades wrapper sends is one backend/openapi.json
 * publishes, matched on method and path. Each export is invoked; nothing is read
 * from its source.
 */
import axios from 'axios';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  otherTransport, refusedTransport, requestsByExport, requestsOf, shapeOf, type SentRequest,
} from '@/tests/transport-census/recordingTransport';

vi.mock('@/lib/api/backend-api-client', async () => ({
  backendApi: (await import('@/tests/transport-census/recordingTransport')).recordingClient,
}));

const openapi = JSON.parse(
  readFileSync(resolve(__dirname, '../../../../../backend/openapi.json'), 'utf8'),
) as { paths: Record<string, Record<string, unknown>> };

/** A literal segment never matches a path parameter, and a filled one only matches one. */
function isPublished(request: SentRequest): boolean {
  const wanted = shapeOf(request).split(' ')[1].split('/');
  return Object.entries(openapi.paths).some(([published, operations]) => {
    const segments = published.split('/');
    return request.method in operations && segments.length === wanted.length &&
      segments.every((segment, i) => (/^\{.+\}$/.test(segment) ? wanted[i] === '{}' : segment === wanted[i]));
  });
}

/** Exports that send nothing: they refuse an unpublished operation, or only shape values. */
const REFUSED = [
  'computeMeanScoresRPC', 'createTranscriptRequest', 'fetchGradesWithRelations', 'fetchMeanScores',
  'fetchTranscriptRequests', 'updateTranscriptStatus',
];
const SENDS_NOTHING = [
  'core.gradeToPoints', 'index.gradeToPoints',
  'grade-write-chunks.GradeWriteBatchError', 'grade-write-chunks.writeGradeRowsInChunks',
  'unpublished.GradesOperationNotPublishedError', 'unpublished.refuseUnpublished',
  ...REFUSED.flatMap((name) => [`index.${name}`, `reports.${name}`]),
].sort();

const loaders = import.meta.glob<object>(['@/lib/api/grades/**/*.ts', '!**/*.test.ts']);
let sentBy: Map<string, SentRequest[]>;

beforeAll(async () => {
  vi.stubGlobal('fetch', refusedTransport('fetch'));
  axios.defaults.adapter = async (config) => refusedTransport('axios')(config.url);
  const modules = Object.fromEntries(await Promise.all(Object.entries(loaders).map(
    async ([path, load]) => [path.replace(/^.*\/grades\/|\.ts$/g, ''), await load()] as const,
  )));
  sentBy = await requestsByExport(modules);
}, 60_000);

describe('grades wrappers call only published operations (PG-90-1)', () => {
  it('sends no unpublished request from any grades wrapper', () => {
    const unpublished = [...sentBy].flatMap(([name, requests]) =>
      requests.filter((request) => !isPublished(request)).map((request) => `${name} ${shapeOf(request)}`));
    expect([...new Set(unpublished)]).toEqual([]);
    expect(otherTransport).toEqual([]);
  });

  it('invokes every wrapper far enough to see what it sends', () => {
    const silent = [...sentBy].filter(([, requests]) => !requests.length).map(([name]) => name);
    expect(silent.sort()).toEqual(SENDS_NOTHING);
    // A census that sees no requests would pass forever.
    const distinct = new Set([...sentBy.values()].flat().map(shapeOf));
    expect(distinct.size).toBeGreaterThan(40);
  });

  it('flags an added unpublished request by method and path, and stays quiet on a published one', async () => {
    const { backendApi: alias } = await import('@/lib/api/backendApi');
    const planted = await requestsOf(async () => {
      await alias.get('/grades/statistics');
      await alias.patch(`/grades/transcripts/requests/${'~v~'}`, {});
      await alias.get('/grades/list');
      await alias.delete('/grades/statistics');
      await alias.get('/grades/counts');
    });
    expect(planted.filter((request) => !isPublished(request)).map(shapeOf)).toEqual([
      'PATCH /api/v1/grades/transcripts/requests/{}',
      'GET /api/v1/grades/list',
      'DELETE /api/v1/grades/statistics',
    ]);
    // A send that goes round the backend client is its own finding.
    await requestsOf(() => axios.get('/api/v1/grades/list'));
    await requestsOf(() => fetch('/api/v1/grades/list'));
    expect(otherTransport.splice(0)).toEqual(['axios /api/v1/grades/list', 'fetch /api/v1/grades/list']);
  });
});
