import { describe,it,expect,vi } from 'vitest';
import { createPracticePersonClient } from './practice-person-client';
const csrf = 'a'.repeat(43);
const response = (stage: string) => new Response(JSON.stringify({stage}),{status:200,headers:{'x-bp-csrf':csrf}});
function deferred() { let resolve!: (value: Response) => void; const promise = new Promise<Response>((done) => { resolve=done; }); return {promise,resolve}; }
describe('practice person BFF wire contract',() => {
  it('bootstraps once, sends exact fields with cookie custody/CSRF and never browser bearer material',async () => {
    const transport=vi.fn<typeof fetch>().mockResolvedValueOnce(new Response('{}',{status:401})).mockResolvedValueOnce(response('register'))
      .mockResolvedValueOnce(response('confirm_email')).mockResolvedValueOnce(response('school_details'));
    const client=createPracticePersonClient(transport);
    expect(await client.resume()).toEqual({stage:'register'});
    expect(await client.register({email:'founder@example.test',password:'test-password-1!'})).toEqual({stage:'confirm_email'});
    expect(await client.confirm('000001')).toEqual({stage:'school_details'});
    expect(transport.mock.calls.map(([path])=>path)).toEqual(['/api/v1/practice/signup/resume','/api/v1/practice/signup/bootstrap','/api/v1/practice/signup/register','/api/v1/practice/signup/confirm']);
    for (const [,init] of transport.mock.calls) {
      expect(init).toMatchObject({credentials:'include',cache:'no-store',mode:'same-origin',redirect:'error'});
      expect(new Headers(init?.headers).has('authorization')).toBe(false);
    }
    expect(transport.mock.calls[2][1]?.body).toBe(JSON.stringify({email:'founder@example.test',password:'test-password-1!'}));
    expect(new Headers(transport.mock.calls[2][1]?.headers).get('x-bp-csrf')).toBe(csrf);
    expect(transport.mock.calls[3][1]?.body).toBe(JSON.stringify({code:'000001'}));
  });
  it('requires current CSRF and refuses failures/malformed state without inventing progress',async () => {
    const transport=vi.fn<typeof fetch>().mockResolvedValue(new Response('{}',{status:404}));
    const client=createPracticePersonClient(transport);
    await expect(client.register({email:'f@example.test',password:'test-password-1!'})).rejects.toThrow('Signup custody unavailable');
    await expect(client.resume()).rejects.toThrow();
    transport.mockResolvedValue(new Response(JSON.stringify({stage:'register'}),{status:200}));
    await expect(client.resume()).rejects.toThrow('Signup custody unavailable');
    transport.mockResolvedValue(response('unknown'));
    await expect(client.resume()).rejects.toThrow();
    await expect(client.confirm('000001')).rejects.toThrow('Signup custody unavailable');
  });
  for (const operation of ['resume','bootstrap','register','confirm'] as const) {
    it(`fences delayed ${operation} after custody disposal`,async () => {
      const delayed=deferred();
      const transport=vi.fn<typeof fetch>();
      if (operation==='register' || operation==='confirm') transport.mockResolvedValueOnce(response('register'));
      if (operation==='bootstrap') transport.mockResolvedValueOnce(new Response('{}',{status:401}));
      transport.mockImplementationOnce(()=>delayed.promise);
      const client=createPracticePersonClient(transport);
      if (operation==='register' || operation==='confirm') await client.resume();
      const pending=operation==='register' ? client.register({email:'f@example.test',password:'test-password-1!'}) : operation==='confirm' ? client.confirm('000001') : client.resume();
      const refusal=expect(pending).rejects.toThrow('Signup custody changed');
      await Promise.resolve();await Promise.resolve();
      client.dispose();delayed.resolve(response('school_details'));await refusal;
      await expect(client.confirm('000001')).rejects.toThrow('Signup custody unavailable');
    });
  }
  it('deduplicates current bootstrap work and an old finally cannot clear its successor',async () => {
    const a=deferred(),b=deferred();
    const transport=vi.fn<typeof fetch>().mockImplementationOnce(()=>a.promise).mockImplementationOnce(()=>b.promise);
    const client=createPracticePersonClient(transport);
    const old=client.resume();expect(client.resume()).toBe(old);
    const refusal=expect(old).rejects.toThrow('Signup custody changed');
    client.dispose();const current=client.resume();
    a.resolve(response('register'));await refusal;expect(client.resume()).toBe(current);
    b.resolve(response('register'));expect(await current).toEqual({stage:'register'});
    expect(transport).toHaveBeenCalledTimes(2);
  });
});
