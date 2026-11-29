import type { PrismaService } from '../../prisma/prisma.service';
import { EmailSenderService } from './email-sender.service';

// Feature 55 FR-001 / INV-SEC-057 (triage row 77 part b): email is initiated
// only through the reserved effect boundary. A send with no effect context, or
// a context with no boundary bound, is refused as non-delivery before any
// provider call or database row.
describe('email initiation admission before effect (row 77b)', () => {
  const env = { ...process.env };
  afterEach(() => {
    process.env = { ...env };
  });

  function build() {
    const touched: string[] = [];
    const prisma = new Proxy(
      {},
      {
        get: (_t, property) => {
          touched.push(String(property));
          throw new Error('database touched before admission');
        },
      },
    ) as unknown as PrismaService;
    return { service: new EmailSenderService(prisma), touched };
  }

  it('reports non-delivery for an unscoped send outside development/test', async () => {
    process.env = { ...env, NODE_ENV: 'production' };
    delete process.env.APP_ENV;
    const fetchSpy = jest.spyOn(global, 'fetch');
    const { service, touched } = build();
    await expect(
      service.sendEmail({ to: 'a@example.org', subject: 's', html: 'h' }),
    ).resolves.toMatchObject({ success: false });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(touched).toEqual([]);
    fetchSpy.mockRestore();
  });

  it('denies a tenant effect when the effect boundary is not bound', async () => {
    const fetchSpy = jest.spyOn(global, 'fetch');
    const { service, touched } = build();
    await expect(
      service.sendEmail({ to: 'a@example.org', subject: 's', html: 'h' }, {
        kind: 'tenant',
      } as never),
    ).resolves.toMatchObject({ success: false });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(touched).toEqual([]);
    fetchSpy.mockRestore();
  });
});
