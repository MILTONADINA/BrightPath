import { z } from 'zod';
import { unwrap, webSessionResponse } from '@/lib/api/auth/web-session-helpers';
import { signupRefusal } from './refusal';
import {
  paymentSchema, progressSchema, quoteSchema, schoolInputSchema, standingSchema,
  type SelfSignupPort,
} from './contract';

export type SignupOperation = 'resume' | 'register' | 'confirm' | 'createSchool' |
  'quote' | 'standing' | 'pay' | 'requestExport';
export interface SignupBffBindings {
  // No default URLs: the joining job supplies canonical, catalogued operation paths.
  paths: Record<SignupOperation, string>;
  csrf: () => string | null;
  // Must change on pre-school custody replacement as well as school sign-in/out.
  custodyRevision: () => string;
  fetchImpl?: typeof fetch;
}

export function createSelfSignupClient(bindings: SignupBffBindings): SelfSignupPort {
  for (const path of Object.values(bindings.paths)) {
    if (!/^\/[a-z0-9][a-z0-9/_-]*$/.test(path)) throw new Error('Invalid BFF operation path');
  }
  async function request<T>(
    operation: SignupOperation, schema: z.ZodType<T>,
    body?: Record<string, unknown>, intent?: string,
  ): Promise<T> {
    const revision = bindings.custodyRevision();
    const csrf = bindings.csrf();
    const method = operation === 'resume' || operation === 'standing' ? 'GET' : 'POST';
    if (method === 'POST' && !csrf) throw new Error('Signup custody is unavailable');
    const result = await webSessionResponse({
      path: bindings.paths[operation], method, body, csrf,
      idempotencyKey: intent, fetchImpl: bindings.fetchImpl,
    });
    if (bindings.custodyRevision() !== revision) throw new Error('Signup custody changed');
    if (result.status < 200 || result.status >= 300) {
      throw signupRefusal(result.status, result.body, result.headers);
    }
    return schema.parse(unwrap<unknown>(result.body));
  }
  return {
    resume: () => request('resume', progressSchema),
    register: async (input, intent) => request('register', progressSchema,
      z.object({ email: z.email(), password: z.string().min(1) }).strict().parse(input), intent),
    confirm: async (input, intent) => request('confirm', progressSchema,
      z.object({ code: z.string().min(1) }).strict().parse(input), intent),
    createSchool: async (input, intent) => request('createSchool', progressSchema, schoolInputSchema.parse(input), intent),
    quote: async (input) => request('quote', quoteSchema.nullable(), z.object({
      country: z.string().regex(/^[A-Z]{2}$/), expectedStudents: z.number().int().nonnegative().safe(),
    }).strict().parse(input)),
    standing: () => request('standing', standingSchema),
    pay: async (input, intent) => request('pay', paymentSchema, z.object({
      quoteId: z.string().min(1), priceVersion: z.string().min(1),
    }).strict().parse(input), intent),
    requestExport: (intent) => request('requestExport', z.object({ status: z.literal('requested') }).strict(), {}, intent),
  };
}
