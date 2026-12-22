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
  const school={name:'Founders School',country_code:'KE',institution_type:'PRIMARY' as const,topology:'standalone' as const,expected_student_count:80,password:'test-password-1!'};
  const opened={stage:'open',schoolId:'10000000-0000-4000-8000-000000000020',trialEndsAt:'2027-01-21T12:00:00.000Z'};
  it('opens the school with the exact fields, intent key and CSRF, then adopts the school CSRF',async () => {
    const next='b'.repeat(43);
    const transport=vi.fn<typeof fetch>().mockResolvedValueOnce(response('school_details'))
      .mockResolvedValueOnce(new Response(JSON.stringify({success:true,data:opened}),{status:200,headers:{'x-bp-csrf':next}}))
      .mockResolvedValueOnce(response('register'));
    const client=createPracticePersonClient(transport);
    await client.resume();
    expect(await client.openSchool(school,'idem-0001')).toEqual(opened);
    expect(transport.mock.calls[1][0]).toBe('/api/v1/practice/signup/school');
    expect(transport.mock.calls[1][1]?.body).toBe(JSON.stringify(school));
    const sent=new Headers(transport.mock.calls[1][1]?.headers);
    expect(sent.get('x-bp-csrf')).toBe(csrf);
    expect(sent.get('idempotency-key')).toBe('idem-0001');
    expect(sent.has('authorization')).toBe(false);
  });
  it('reports only the closed school-opening refusals',async () => {
    const refused=(status:number,message:string)=>new Response(JSON.stringify({success:false,error:{code:'X',message}}),{status});
    const transport=vi.fn<typeof fetch>().mockResolvedValueOnce(response('school_details'))
      .mockResolvedValueOnce(refused(503,'SCHOOL_TRIAL_OFFER_UNAVAILABLE'))
      .mockResolvedValueOnce(refused(409,'SCHOOL_SIGNUP_DUPLICATE_SCHOOL'))
      .mockResolvedValueOnce(refused(409,'private server detail'));
    const client=createPracticePersonClient(transport);
    await client.resume();
    await expect(client.openSchool(school,'idem-0001')).rejects.toMatchObject({code:'SCHOOL_TRIAL_OFFER_UNAVAILABLE'});
    await expect(client.openSchool(school,'idem-0001')).rejects.toMatchObject({code:'SCHOOL_SIGNUP_DUPLICATE_SCHOOL'});
    await expect(client.openSchool(school,'idem-0001')).rejects.not.toHaveProperty('code');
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
