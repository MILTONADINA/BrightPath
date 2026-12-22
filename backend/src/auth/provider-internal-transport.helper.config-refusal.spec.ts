import { providerInternalTransport } from './provider-internal-transport.helper';

it.each(['SUPABASE_INTERNAL_URL', 'SUPABASE_URL'])(
  'requires explicit %s even when public aliases exist',
  (name) => {
    for (const value of [undefined, '', '   ']) {
      const transport = jest.fn<typeof fetch>();
      const env = {
        SUPABASE_URL: 'https://provider.example.test',
        SUPABASE_INTERNAL_URL: 'https://provider.example.test',
        VITE_SUPABASE_URL: 'https://alias.example.test',
        [name]: value,
      };
      expect(() => providerInternalTransport(env, transport)).toThrow(
        `SUPABASE_NOT_CONFIGURED: ${name}`,
      );
      expect(transport).not.toHaveBeenCalled();
    }
  },
);

it('uses an explicitly configured hosted origin without private-gateway custody', async () => {
  const transport = jest
    .fn<typeof fetch>()
    .mockResolvedValue(new Response('{}'));
  await providerInternalTransport(
    {
      SUPABASE_URL: 'https://provider.example.test',
      SUPABASE_INTERNAL_URL: 'https://provider.example.test',
    },
    transport,
  )('https://provider.example.test/auth/v1/token', {
    method: 'POST',
    body: '{}',
  });
  expect(transport).toHaveBeenCalledWith(
    'https://provider.example.test/auth/v1/token',
    expect.objectContaining({
      method: 'POST',
      body: '{}',
      redirect: 'error',
      credentials: 'omit',
      cache: 'no-store',
    }),
  );
});
