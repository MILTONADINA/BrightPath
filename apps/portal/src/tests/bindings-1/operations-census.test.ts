/**
 * PB-15 (INV-AUTHZ-169): every request the files this branch owns send matches the
 * method and path of a generated operation that backend/openapi.json publishes.
 * Each export is invoked; nothing is read from its source.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { API_OPERATIONS } from '@brightpath/shared/api';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import {
  otherTransport, requestsByExport, shapeOf, type SentRequest,
} from '@/tests/transport-census/recordingTransport';

vi.mock('@/lib/api/backend-api-client', async () => ({
  backendApi: (await import('@/tests/transport-census/recordingTransport')).recordingClient,
}));
vi.mock('@/lib/web-session/step-up-broker', () => ({
  withStepUp: (_purpose: string, run: () => unknown) => run(),
}));
// The query library is the hook's caller here: an enabled query and every mutation run.
vi.mock('@tanstack/react-query', async () => {
  const { anything } = await import('@/tests/transport-census/recordingTransport');
  return {
    useQuery: (options: { enabled?: unknown; queryFn: (context: unknown) => unknown }) =>
      (options.enabled === false ? undefined : options.queryFn(anything())),
    useMutation: (options: { mutationFn: (input: unknown) => unknown }) => options.mutationFn(anything()),
    useQueryClient: () => anything(),
  };
});

const loaders = import.meta.glob<object>([
  '@/hooks/usePlatformPerformance.ts',
  '@/hooks/useTvet/competencyAttempts.ts',
  '@/hooks/useTvet/competencyAwards.ts',
  '@/lib/api/analytics/risk-and-advanced.ts',
  '@/lib/api/communication/integrations-and-workflows.ts',
  '@/lib/api/platform/directory-and-reports.ts',
  '@/lib/api/sessions/mfa-and-devices.ts',
  '@/lib/api/tertiary.ts',
  '@/lib/featureFlags.ts',
  '@/lib/pdf/pdf-generator/academic.ts',
  '@/lib/subjects.ts',
]);

const spec: { paths: Record<string, Record<string, unknown>> } = JSON.parse(
  readFileSync(resolve(process.cwd(), '../../backend/openapi.json'), 'utf8')
);
const shape = (path: string) => path.replace(/\{[^}]*\}/g, '{}');
const published = new Set(
  Object.values(API_OPERATIONS)
    .filter((operation) => spec.paths[operation.path]?.[operation.method.toLowerCase()])
    .map((operation) => `${operation.method} ${shape(operation.path)}`)
);

/** Literal segments the portal writes where the published path takes a parameter. */
const PARAMETERISED: Record<string, string> = {
  'GET /api/v1/integrations/provider/airtel': 'GET /api/v1/integrations/provider/{}',
  'GET /api/v1/integrations/provider/mtn': 'GET /api/v1/integrations/provider/{}',
};
const resolves = (key: string) => published.has(PARAMETERISED[key] ?? key);

/** Exports that send nothing: each refuses, or answers locally, before any request. */
const SENDS_NOTHING = [
  ...['usePlatformPerformance.usePlatformPerformance'].map((name) => `hooks/${name}`),
  ...['useCompetencyAccommodations', 'useCompetencyAttempts', 'useCompetencyRuleVersion']
    .map((name) => `hooks/useTvet/competencyAttempts.${name}`),
  'hooks/useTvet/competencyAwards.useCompetencyAwardDecisions',
  ...['fetchRiskDashboardStats', 'fetchStudentRiskScore', 'fetchStudentRiskScores']
    .map((name) => `lib/api/analytics/risk-and-advanced.${name}`),
  ...['createBulkNotificationRecords', 'fetchAllRecipients', 'fetchClassEnrollmentIds', 'fetchDepartmentStaffIds',
    'fetchProfilePhoneNumbers', 'fetchSandboxSettings', 'updateSandboxMode']
    .map((name) => `lib/api/communication/integrations-and-workflows.${name}`),
  ...['deleteCustomReport', 'runCustomReport', 'saveCustomReport']
    .map((name) => `lib/api/platform/directory-and-reports.${name}`),
  'lib/api/sessions/mfa-and-devices.logLoginAttempt',
  ...['generateTranscript', 'registerStudentForCourse', 'updateCourseGrade'].map((name) => `lib/api/tertiary.${name}`),
  ...['generateReportCard', 'generateTimetable', 'generateTranscript']
    .map((name) => `lib/pdf/pdf-generator/academic.${name}`),
  'lib/subjects.validateOptionGroupSelections',
  // Query-key builders and the flag cache reset: values only.
  ...['accommodations', 'attempts', 'rule', 'unitVersions']
    .map((name) => `hooks/useTvet/competencyAttempts.COMPETENCY_ATTEMPT_KEYS.${name}`),
  ...['decisions', 'eligibility'].map((name) => `hooks/useTvet/competencyAwards.COMPETENCY_AWARD_KEYS.${name}`),
  'lib/featureFlags.featureFlags.clearCache',
].sort();

let sentBy: Map<string, SentRequest[]>;

beforeAll(async () => {
  const modules = Object.fromEntries(await Promise.all(Object.entries(loaders).map(
    async ([path, load]) => [path.replace(/^.*\/src\/|\.ts$/g, ''), await load()] as const,
  )));
  sentBy = await requestsByExport(modules);
}, 60_000);

describe('PB-15 no call to a path the backend does not publish', () => {
  it('PB-15 resolves every request of every export to a published method and path', () => {
    const unresolved = [...sentBy].flatMap(([name, requests]) =>
      requests.filter((request) => !resolves(shapeOf(request))).map((request) => `${name} ${shapeOf(request)}`));
    expect([...new Set(unresolved)]).toEqual([]);
    expect(otherTransport).toEqual([]);
  });

  it('PB-15 invokes every export far enough to see what it sends', () => {
    const silent = [...sentBy].filter(([, requests]) => !requests.length).map(([name]) => name);
    expect(silent.sort()).toEqual(SENDS_NOTHING);
    const distinct = new Set([...sentBy.values()].flat().map(shapeOf));
    expect(distinct.size).toBeGreaterThan(50);
  });

  it('PB-15 allows the generated-operation request form in the flag reader only', () => {
    const generated = [...sentBy]
      .filter(([, requests]) => requests.some((request) => request.via === 'request'))
      .map(([name]) => name.split('.')[0]);
    expect([...new Set(generated)]).toEqual(['lib/featureFlags']);
  });
});
