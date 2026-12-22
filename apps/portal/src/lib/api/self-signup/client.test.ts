import { describe, expect, it, vi } from 'vitest';
import { createSelfSignupClient, type SignupOperation } from './client';
import { quoteSchema, standingLifetime, standingSchema } from './contract';
import { deferred, quoteFixture, standingFixture } from './fixtures.test-helper';
import { SignupApproverRequiredError, signupRefusal } from './refusal';

const operations: SignupOperation[] = ['resume', 'register', 'confirm', 'createSchool', 'quote', 'standing', 'pay', 'requestExport'];
const paths = Object.fromEntries(operations.map((operation) => [operation, `/candidate/${operation.toLowerCase()}`]));
function bindings(fetchImpl: typeof fetch, custodyRevision = () => 'custody-1') {
  return {
    paths: {
      resume: paths.resume, register: paths.register, confirm: paths.confirm, createSchool: paths.createSchool,
      quote: paths.quote, standing: paths.standing, pay: paths.pay, requestExport: paths.requestExport,
    },
    csrf: () => 'test-csrf-1', custodyRevision, fetchImpl,
  };
}
const reply = (body: unknown) => new Response(JSON.stringify({ success: true, data: body }), { status: 200 });

describe('candidate self-signup BFF contract', () => {
  it('hands exact fields to same-origin BFF without provider authorization or caller scope', async () => {
    const bodies = [
      { stage: 'register' }, { stage: 'confirm_email' }, { stage: 'school_details' }, { stage: 'open' },
      quoteFixture(), standingFixture(), { status: 'pending' }, { status: 'requested' },
    ];
    const transport = vi.fn<typeof fetch>(async () => reply(bodies.shift()));
    const client = createSelfSignupClient(bindings(transport));
    await client.resume();
    const password = ['test', 'pass', '1'].join('-');
    await client.register({ email: 'owner@example.test', password }, 'idem-0001');
    await client.confirm({ code: '123456' }, 'idem-0002');
    const school = { name: 'Practice School', country: 'KE', institutionType: 'primary', expectedStudents: 80 };
    await client.createSchool(school, 'idem-0003');
    await client.quote({ country: 'KE', expectedStudents: 80 });
    await client.standing();
    await client.pay({ quoteId: 'quote-1', priceVersion: 'price-1' }, 'idem-0004');
    await client.requestExport('idem-0005');
    expect(transport).toHaveBeenCalledTimes(8);
    for (const [index, [url, init]] of transport.mock.calls.entries()) {
      expect(url).toBe(`/api/v1${paths[operations[index]]}`);
      expect(init).toMatchObject({ credentials: 'include', cache: 'no-store', redirect: 'error', mode: 'same-origin' });
      const headers = new Headers(init?.headers);
      expect(headers.has('authorization')).toBe(false);
      expect(headers.has('cookie')).toBe(false);
      if (init?.method === 'POST') expect(headers.get('x-bp-csrf')).toBe('test-csrf-1');
    }
    expect(JSON.parse(String(transport.mock.calls[1][1]?.body))).toEqual({ email: 'owner@example.test', password });
    expect(JSON.parse(String(transport.mock.calls[2][1]?.body))).toEqual({ code: '123456' });
    expect(JSON.parse(String(transport.mock.calls[3][1]?.body))).toEqual(school);
    expect(JSON.parse(String(transport.mock.calls[4][1]?.body))).toEqual({ country: 'KE', expectedStudents: 80 });
    expect(JSON.parse(String(transport.mock.calls[6][1]?.body))).toEqual({ quoteId: 'quote-1', priceVersion: 'price-1' });
    expect(new Headers(transport.mock.calls[6][1]?.headers).get('X-Idempotency-Key')).toBe('idem-0004');
  });

  it.each(operations)('fences %s replies after a custody rotation', async (operation) => {
    const pending = deferred<Response>();
    let revision = 'custody-1';
    const client = createSelfSignupClient(bindings(vi.fn<typeof fetch>(() => pending.promise), () => revision));
    const calls: Record<SignupOperation, () => Promise<unknown>> = {
      resume: () => client.resume(), register: () => client.register({ email: 'a@example.test', password: ['test', 'pass'].join('-') }, 'idem-1'),
      confirm: () => client.confirm({ code: '123456' }, 'idem-1'),
      createSchool: () => client.createSchool({ name: 'A', country: 'KE', institutionType: 'primary', expectedStudents: 0 }, 'idem-1'),
      quote: () => client.quote({ country: 'KE', expectedStudents: 0 }), standing: () => client.standing(),
      pay: () => client.pay({ quoteId: 'quote-1', priceVersion: 'price-1' }, 'idem-1'), requestExport: () => client.requestExport('idem-1'),
    };
    const result = calls[operation]();
    revision = 'custody-2';
    pending.resolve(reply({ stage: 'open' }));
    await expect(result).rejects.toThrow('Signup custody changed');
  });

  it('refuses remote paths, missing CSRF, privilege injection and malformed replies', async () => {
    const transport = vi.fn<typeof fetch>(async () => reply({ stage: 'open', access_token: ['test', 'token', '1'].join('-') }));
    const config = bindings(transport);
    expect(() => createSelfSignupClient({ ...config, paths: { ...config.paths, register: '//remote.test/register' } })).toThrow('Invalid BFF operation path');
    await expect(createSelfSignupClient({ ...config, csrf: () => null }).confirm({ code: '123456' }, 'idem-1')).rejects.toThrow('Signup custody is unavailable');
    const client = createSelfSignupClient(config);
    const input = { name: 'A', country: 'KE', institutionType: 'primary', expectedStudents: 1, tenantId: 'other-school' };
    await expect(client.createSchool(input, 'idem-1')).rejects.toThrow();
    expect(transport).not.toHaveBeenCalled();
    await expect(client.resume()).rejects.toThrow();
  });

  it.each([401, 403, 404, 429, 503])('does not turn HTTP %s into unpaid continuation', async (status) => {
    const transport = vi.fn<typeof fetch>(async () => new Response('{}', { status }));
    await expect(createSelfSignupClient(bindings(transport)).resume()).rejects.toThrow();
  });
  it.each([{ code: 'SCHOOL_APPROVER_REQUIRED' }, { error: { code: 'SCHOOL_APPROVER_REQUIRED' } }])(
    'preserves only the closed approver refusal through the BFF: %j', async (body) => {
      const transport = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({ ...body, message: 'protected details' }), { status: 403 }));
      const client = createSelfSignupClient(bindings(transport));
      await expect(client.confirm({ code: '123456' }, 'idem-1')).rejects.toBeInstanceOf(SignupApproverRequiredError);
      await expect(client.confirm({ code: '123456' }, 'idem-1')).rejects.not.toThrow('protected details');
    },
  );
  it.each([null, {}, { error: null }, { error: 'SCHOOL_APPROVER_REQUIRED' }, { code: 'unreviewed-code' }])(
    'does not promote an unknown refusal shape to approver authority: %j', (body) => {
      expect(signupRefusal(403, body)).not.toBeInstanceOf(SignupApproverRequiredError);
      expect(signupRefusal(503, { code: 'SCHOOL_APPROVER_REQUIRED' })).not.toBeInstanceOf(SignupApproverRequiredError);
    },
  );
  it('fences a delayed approver refusal after custody rotation, not only success replies', async () => {
    const pending = deferred<Response>();
    let revision = 'custody-1';
    const client = createSelfSignupClient(bindings(vi.fn<typeof fetch>(() => pending.promise), () => revision));
    const result = client.confirm({ code: '123456' }, 'idem-1');
    revision = 'custody-2';
    pending.resolve(new Response(JSON.stringify({ code: 'SCHOOL_APPROVER_REQUIRED' }), { status: 403 }));
    await expect(result).rejects.toThrow('Signup custody changed');
  });
  it('validates exact money, trial windows, active basis and reminders; bounds cache at trial end', () => {
    expect(quoteSchema.safeParse({ ...quoteFixture(), total: 8000 }).success).toBe(false);
    expect(quoteSchema.safeParse({ ...quoteFixture(), expiresAt: quoteFixture().serverNow }).success).toBe(false);
    expect(standingSchema.safeParse(standingFixture({ daysLeft: 0 })).success).toBe(false);
    expect(standingSchema.safeParse(standingFixture({ reminderDays: 3 })).success).toBe(false);
    expect(standingSchema.safeParse(standingFixture({ quote: quoteFixture() })).success).toBe(false);
    expect(standingLifetime(standingFixture({ trialEndsAt: '2026-12-22T12:00:01Z' }))).toBe(1000);
    expect(standingLifetime(standingFixture({ state: 'paid', reminderDays: null, trialEndsAt: '2026-12-01T12:00:00Z' }))).toBe(60000);
  });
});
