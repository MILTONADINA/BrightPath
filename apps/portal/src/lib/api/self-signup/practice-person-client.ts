import { unwrap, webSessionResponse } from '@/lib/api/auth/web-session-helpers';
import { progressSchema, type SignupProgress } from './contract';
import { signupRefusal } from './refusal';

/** Practice projection only. The backend, not this pathname or build flag, admits custody. */
export function createPracticePersonClient(fetchImpl: typeof fetch = fetch) {
  let revision = 0;
  let csrf: string | null = null;
  let resuming: Promise<SignupProgress> | null = null;
  async function call(path: string, method: 'GET' | 'POST', body?: Record<string, unknown>) {
    const bound = revision;
    const result = await webSessionResponse({ path: `/practice/signup/${path}`, method, body, csrf, fetchImpl });
    if (bound !== revision) throw new Error('Signup custody changed');
    return result;
  }
  function progress(result: Awaited<ReturnType<typeof call>>, captureCsrf = false) {
    if (result.status < 200 || result.status >= 300) throw signupRefusal(result.status, result.body, result.headers);
    const value = progressSchema.parse(unwrap<unknown>(result.body));
    if (captureCsrf) {
      const supplied = result.headers?.get('x-bp-csrf');
      if (!supplied || !/^[A-Za-z0-9_-]{43}$/.test(supplied)) throw new Error('Signup custody unavailable');
      csrf = supplied;
    }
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
    dispose() { revision += 1; csrf = null; resuming = null; },
  };
}
