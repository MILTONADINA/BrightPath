import { z } from 'zod';
import { unwrap, webSessionResponse } from '@/lib/api/auth/web-session-helpers';
import type { InstitutionType } from '@/pages/organization/institutions/institutionsApi';
import { progressSchema, type SignupProgress } from './contract';
import { signupRefusal } from './refusal';
import { schoolOpenRefusal } from './school-open-refusal';

/** Exact backend wire names for POST practice/signup/school. */
export interface PracticeSchoolInput {
  name: string;
  country_code: string;
  institution_type: InstitutionType;
  topology: 'standalone' | 'group';
  expected_student_count: number;
  password: string;
}
const openedSchema = z.object({
  stage: z.literal('open'), schoolId: z.uuid(), trialEndsAt: z.iso.datetime({ offset: true }),
}).strict();
export type OpenedSchool = z.infer<typeof openedSchema>;

/** Practice projection only. The backend, not this pathname or build flag, admits custody. */
export function createPracticePersonClient(fetchImpl: typeof fetch = fetch) {
  let revision = 0;
  let csrf: string | null = null;
  let resuming: Promise<SignupProgress> | null = null;
  async function call(path: string, method: 'GET' | 'POST', body?: Record<string, unknown>, intent?: string) {
    const bound = revision;
    const result = await webSessionResponse({ path: `/practice/signup/${path}`, method, body, csrf, idempotencyKey: intent, idempotencyHeader: 'Idempotency-Key', fetchImpl });
    if (bound !== revision) throw new Error('Signup custody changed');
    return result;
  }
  function captured(result: Awaited<ReturnType<typeof call>>): string {
    const supplied = result.headers?.get('x-bp-csrf');
    if (!supplied || !/^[A-Za-z0-9_-]{43}$/.test(supplied)) throw new Error('Signup custody unavailable');
    return supplied;
  }
  function progress(result: Awaited<ReturnType<typeof call>>, captureCsrf = false) {
    if (result.status < 200 || result.status >= 300) throw signupRefusal(result.status, result.body, result.headers);
    const value = progressSchema.parse(unwrap<unknown>(result.body));
    if (captureCsrf) csrf = captured(result);
    return value;
  }
  async function resume() {
    let result = await call('resume', 'GET');
    if (result.status === 401 || result.status === 403) result = await call('bootstrap', 'POST', {});
    return progress(result, true);
  }
  return {
    resume(): Promise<SignupProgress> {
      if (!resuming) {
        const operation = resume().finally(() => { if (resuming === operation) resuming = null; });
        resuming = operation;
      }
      return resuming;
    },
    async register(input: { email: string; password: string }) {
      if (!csrf) throw new Error('Signup custody unavailable');
      return progress(await call('register', 'POST', input));
    },
    async confirm(code: string) {
      if (!csrf) throw new Error('Signup custody unavailable');
      return progress(await call('confirm', 'POST', { code }));
    },
    async openSchool(input: PracticeSchoolInput, intent: string): Promise<OpenedSchool> {
      if (!csrf) throw new Error('Signup custody unavailable');
      const result = await call('school', 'POST', { ...input }, intent);
      if (result.status < 200 || result.status >= 300) throw schoolOpenRefusal(result.status, result.body, result.headers);
      const opened = openedSchema.parse(unwrap<unknown>(result.body));
      // The server replaced pre-school custody with the school session cookie.
      csrf = captured(result);
      return opened;
    },
    dispose() { revision += 1; csrf = null; resuming = null; },
  };
}
