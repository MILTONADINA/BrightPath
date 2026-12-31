/**
 * Wave E (AC7): every attendance wrapper the configured screens use calls only
 * an operation published in backend/openapi.json, and sends only query
 * parameters and body fields that operation's DTO accepts (the backend rejects
 * unknown fields). The calls are recorded at the transport adapter.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { InternalAxiosRequestConfig } from 'axios';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/api/backend-api-client', async () => {
  const { default: client } = await import('axios');
  return { backendApi: client.create() };
});

import { backendApi } from '@/lib/api/backendApi';
import * as configured from '@/lib/api/attendance-configured';
import { getCommittedRegister } from '@/lib/api/attendance-configured-register';

interface Schema {
  $ref?: string; properties?: Record<string, Schema>; items?: Schema; allOf?: Schema[];
}
interface Operation {
  parameters?: { name: string; in: string }[];
  requestBody?: { content: Record<string, { schema: Schema }> };
}
const spec = JSON.parse(readFileSync(resolve(process.cwd(), '../../backend/openapi.json'), 'utf8')) as {
  paths: Record<string, Record<string, Operation>>;
  components: { schemas: Record<string, Schema> };
};

const ID = '11111111-1111-4111-8111-111111111111';
const CALLS: [string, () => Promise<unknown>][] = [
  ['createPolicyDraft', () => configured.createPolicyDraft(ID, { sessions: [{ id: 'morning' }], statuses: ['PRESENT'] })],
  ['publishPolicy', () => configured.publishPolicy(ID, ID)],
  ['getCurrentPolicy', () => configured.getCurrentPolicy()],
  ['fetchCurrentAttendancePolicy', () => configured.fetchCurrentAttendancePolicy()],
  ['listPolicies', () => configured.listPolicies({ limit: 20, before_version_no: 2 })],
  ['openConfiguredSession', () => configured.openConfiguredSession({
    intent_id: ID, cohort_id: ID, session_date: '2026-12-22', configured_session_id: 'morning',
  })],
  ['listConfiguredSessions', () => configured.listConfiguredSessions({ cohort_id: ID, limit: 20, after: 'c1' })],
  ['getConfiguredSession', () => configured.getConfiguredSession(ID)],
  ['getFullConfiguredRoster', () => configured.getFullConfiguredRoster(ID)],
  ['commitConfiguredSession', () => configured.commitConfiguredSession(ID, {
    intent_id: ID, base_roster_version: 1, policy_version_id: ID, marks: [{ learner_id: ID, status: 'PRESENT' }],
  })],
  ['listMarkableCohortIds', () => configured.listMarkableCohortIds()],
  ['getCommittedRegister', () => getCommittedRegister(ID, { after: 'c1', limit: 50, include_history: true })],
];

let sent: InternalAxiosRequestConfig[] = [];
const original = backendApi.defaults.adapter;
beforeAll(() => {
  backendApi.defaults.adapter = async (config) => {
    sent.push(config);
    const data = { data: [], meta: { limit: 100, hasMore: false, nextCursor: null } };
    return { data, status: 200, statusText: 'OK', headers: {}, config };
  };
});
afterAll(() => { backendApi.defaults.adapter = original; });

const operationFor = (method: string, url: string): Operation | undefined => {
  const path = `/api/v1${url}`;
  const match = Object.entries(spec.paths).find(([template, item]) =>
    method in item && new RegExp(`^${template.replace(/\{[^}]+\}/g, '[^/]+')}$`).test(path));
  return match?.[1][method];
};

/** Every body key, recursively, that the schema does not declare. */
function unknownFields(value: unknown, schema: Schema, at: string): string[] {
  const resolved = schema.$ref ? spec.components.schemas[schema.$ref.split('/').pop()!] : schema;
  const merged = resolved.allOf?.length === 1 ? { ...resolved, ...resolved.allOf[0] } : resolved;
  const target = merged.$ref ? spec.components.schemas[merged.$ref.split('/').pop()!] : merged;
  if (Array.isArray(value)) return value.flatMap((v) => unknownFields(v, target.items ?? {}, `${at}[]`));
  // A free-form object (no declared properties) constrains nothing here.
  if (typeof value !== 'object' || value === null || !target.properties) return [];
  return Object.entries(value).flatMap(([key, v]) =>
    key in target.properties! ? unknownFields(v, target.properties![key], `${at}.${key}`) : [`${at}.${key}`]);
}

describe('attendance wrappers against the published contract', () => {
  it.each(CALLS)('%s calls a published operation with accepted fields only', async (_name, call) => {
    sent = [];
    await call().catch(() => undefined);
    expect(sent.length, 'the wrapper made no call').toBeGreaterThan(0);
    for (const request of sent) {
      const method = request.method!.toLowerCase();
      const operation = operationFor(method, request.url!);
      expect(operation, `${method.toUpperCase()} ${request.url} is not published`).toBeDefined();
      const accepted = (operation!.parameters ?? []).filter((p) => p.in === 'query').map((p) => p.name);
      const query = Object.entries((request.params ?? {}) as Record<string, unknown>)
        .filter(([, v]) => v !== undefined).map(([k]) => k);
      expect(query.filter((k) => !accepted.includes(k)), `query of ${request.url}`).toEqual([]);
      if (request.data !== undefined) {
        const schema = operation!.requestBody?.content['application/json']?.schema;
        expect(schema, `${request.url} declares no JSON body`).toBeDefined();
        expect(unknownFields(JSON.parse(request.data as string), schema!, 'body')).toEqual([]);
      }
    }
  });

  it('covers every backend-calling export of the two wrapper modules', () => {
    const source = readFileSync(resolve(process.cwd(), 'src/lib/api/attendance-configured.ts'), 'utf8');
    const calling = [...source.matchAll(/export async function (\w+)[\s\S]*?(?=\nexport |$)/g)]
      .filter((m) => m[0].includes('backendApi.')).map((m) => m[1]);
    const covered = CALLS.map(([name]) => name);
    expect(calling.filter((name) => !covered.includes(name))).toEqual([]);
  });
});
