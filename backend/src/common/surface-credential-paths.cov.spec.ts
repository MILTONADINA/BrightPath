import {
  classifyClientRequest,
  type ClientRequestTarget,
} from './surface-credential-paths.helper';

const base = (over: Partial<ClientRequestTarget>): ClientRequestTarget => ({
  surface: 'portal',
  url: '/api/x',
  declaredOrigins: ['https://app.example.test'],
  providerHosts: ['proj.supabase.test'],
  backendOrigin: 'https://api.example.test',
  ...over,
});

describe('classifyClientRequest coverage gaps', () => {
  it('rejects an unparseable URL', () => {
    const r = classifyClientRequest(base({ url: 'http://' }));
    expect(r.allowed).toBe(false);
    expect(JSON.stringify(r.findings)).toContain('unparseable');
  });

  it('rejects provider-host requests outside any known path class', () => {
    const r = classifyClientRequest(
      base({ url: 'https://proj.supabase.test/other/thing' }),
    );
    expect(r.allowed).toBe(false);
    expect(JSON.stringify(r.findings)).toContain('portal:provider');
  });

  it('allows any same-origin marketing path, not only /api', () => {
    const r = classifyClientRequest(
      base({ surface: 'marketing', url: '/pricing' }),
    );
    expect(r).toEqual({ allowed: true, findings: [] });
  });
});
