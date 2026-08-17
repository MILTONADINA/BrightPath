import {
  dispatchCommunicationRecipients,
  type DispatchCommunication,
} from './communications-dispatch.helper';

const TENANT = 't-tagged';

const comm = (
  over: Partial<DispatchCommunication> = {},
): DispatchCommunication => ({
  id: 'c-tagged',
  type: 'email',
  subject: 'Tagged subject',
  body: 'Tagged body',
  ...over,
});

const pending = (id: string, recipientId = `p-${id}`) => ({
  id,
  recipient_id: recipientId,
  delivery_status: 'pending',
});

/**
 * Recipient fan-out for a queued communication. Every branch here decides
 * whether a parent actually got the message and whether the durable
 * `communication_recipients` row ends up telling the truth about it, so the
 * assertions below pin the delivery_status writes and their tenant scoping
 * (Prisma runs as service_role and bypasses RLS).
 */
describe('dispatchCommunicationRecipients', () => {
  let prisma: any;
  let email: { sendEmail: jest.Mock };
  let invoke: jest.Mock;
  let supabase: any;

  const run = (communication = comm()) =>
    dispatchCommunicationRecipients(
      prisma,
      email as any,
      supabase,
      TENANT,
      communication,
    );

  beforeEach(() => {
    prisma = {
      communication_recipients: {
        findMany: jest.fn(),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      profiles: {
        findFirst: jest.fn().mockResolvedValue({
          email: 'recipient-tag@example.test',
          phone: '+254700000001',
        }),
      },
    };
    email = { sendEmail: jest.fn().mockResolvedValue({ success: true }) };
    invoke = jest
      .fn()
      .mockResolvedValue({ error: null, data: { success: true } });
    supabase = { getClient: () => ({ functions: { invoke } }) };
  });

  it('advances the keyset cursor past a full page instead of re-sending it', async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) =>
      pending(`r-${String(index + 1).padStart(3, '0')}`),
    );
    prisma.communication_recipients.findMany
      .mockResolvedValueOnce(firstPage)
      .mockResolvedValueOnce([]);

    const result = await run();

    expect(result).toEqual({ sent: 100, total: 100 });
    expect(email.sendEmail).toHaveBeenCalledTimes(100);
    expect(prisma.communication_recipients.findMany).toHaveBeenCalledTimes(2);
    const [firstQuery, secondQuery] =
      prisma.communication_recipients.findMany.mock.calls.map(
        (call: unknown[]) => call[0] as Record<string, unknown>,
      );
    expect(firstQuery).toMatchObject({
      where: { tenant_id: TENANT, communication_id: 'c-tagged' },
      orderBy: { id: 'asc' },
      take: 100,
    });
    expect(firstQuery.cursor).toBeUndefined();
    expect(secondQuery).toMatchObject({
      where: { tenant_id: TENANT, communication_id: 'c-tagged' },
      cursor: { id: 'r-100' },
      skip: 1,
    });
  });

  it('counts non-pending and unlinked recipients without re-dispatching them', async () => {
    prisma.communication_recipients.findMany.mockResolvedValueOnce([
      { id: 'r-sent', recipient_id: 'p-1', delivery_status: 'sent' },
      { id: 'r-bounced', recipient_id: 'p-2', delivery_status: 'failed' },
      { id: 'r-orphan', recipient_id: null, delivery_status: 'pending' },
    ]);

    const result = await run();

    expect(result).toEqual({ sent: 1, total: 3 });
    expect(email.sendEmail).not.toHaveBeenCalled();
    expect(prisma.communication_recipients.updateMany).not.toHaveBeenCalled();
  });

  it('gives up a recipient it loses the claim race for, without sending', async () => {
    prisma.communication_recipients.findMany.mockResolvedValueOnce([
      pending('r-1'),
    ]);
    prisma.communication_recipients.updateMany.mockResolvedValueOnce({
      count: 0,
    });

    const result = await run();

    expect(result).toEqual({ sent: 0, total: 1 });
    expect(email.sendEmail).not.toHaveBeenCalled();
    expect(prisma.communication_recipients.updateMany).toHaveBeenCalledTimes(1);
    expect(
      prisma.communication_recipients.updateMany.mock.calls[0][0],
    ).toMatchObject({
      where: { id: 'r-1', tenant_id: TENANT, delivery_status: 'pending' },
      data: { delivery_status: 'queued' },
    });
  });

  it('records a thrown email provider error as failed rather than aborting the batch', async () => {
    prisma.communication_recipients.findMany.mockResolvedValueOnce([
      pending('r-1'),
      pending('r-2'),
    ]);
    email.sendEmail.mockRejectedValueOnce(new Error('smtp-down-tag'));

    const result = await run();

    expect(result).toEqual({ sent: 1, total: 2 });
    const finalWrites = prisma.communication_recipients.updateMany.mock.calls
      .map((call: unknown[]) => call[0] as any)
      .filter((args: any) => args.where.delivery_status === 'queued');
    expect(finalWrites).toHaveLength(2);
    const failed = finalWrites.find((args: any) => args.where.id === 'r-1');
    expect(failed.where.tenant_id).toBe(TENANT);
    expect(failed.data.delivery_status).toBe('failed');
    expect(failed.data.delivered_at).toBeNull();
    const sent = finalWrites.find((args: any) => args.where.id === 'r-2');
    expect(sent.data.delivery_status).toBe('sent');
    expect(sent.data.delivered_at).toBeInstanceOf(Date);
  });

  it('records a thrown sms edge-function error as failed', async () => {
    prisma.communication_recipients.findMany.mockResolvedValueOnce([
      pending('r-1'),
    ]);
    invoke.mockRejectedValueOnce(new Error('edge-down-tag'));

    const result = await run(comm({ type: 'sms' }));

    expect(result).toEqual({ sent: 0, total: 1 });
    expect(invoke.mock.calls[0][0]).toBe('send-sms');
    const finalWrite =
      prisma.communication_recipients.updateMany.mock.calls[1][0];
    expect(finalWrite.where).toMatchObject({
      id: 'r-1',
      tenant_id: TENANT,
      delivery_status: 'queued',
    });
    expect(finalWrite.data.delivery_status).toBe('failed');
    expect(finalWrite.data.delivered_at).toBeNull();
  });

  it('does not report a simulated whatsapp send as delivered', async () => {
    prisma.communication_recipients.findMany.mockResolvedValueOnce([
      pending('r-1'),
    ]);
    invoke.mockResolvedValueOnce({
      error: null,
      data: { success: true, simulation: true },
    });

    const result = await run(comm({ type: 'whatsapp' }));

    expect(result).toEqual({ sent: 0, total: 1 });
    expect(invoke.mock.calls[0][0]).toBe('send-whatsapp');
    expect(
      prisma.communication_recipients.updateMany.mock.calls[1][0].data,
    ).toMatchObject({ delivery_status: 'failed', delivered_at: null });
  });

  it('treats an edge-function error envelope as failed', async () => {
    prisma.communication_recipients.findMany.mockResolvedValueOnce([
      pending('r-1'),
    ]);
    invoke.mockResolvedValueOnce({
      error: { message: 'boom-tag' },
      data: null,
    });

    const result = await run(comm({ type: 'sms' }));

    expect(result).toEqual({ sent: 0, total: 1 });
    expect(
      prisma.communication_recipients.updateMany.mock.calls[1][0].data
        .delivery_status,
    ).toBe('failed');
  });

  it('marks an sms recipient with no phone number failed without calling the provider', async () => {
    prisma.communication_recipients.findMany.mockResolvedValueOnce([
      pending('r-1'),
    ]);
    prisma.profiles.findFirst.mockResolvedValueOnce({
      email: 'recipient-tag@example.test',
      phone: null,
    });

    const result = await run(comm({ type: 'sms' }));

    expect(result).toEqual({ sent: 0, total: 1 });
    expect(invoke).not.toHaveBeenCalled();
    expect(
      prisma.communication_recipients.updateMany.mock.calls[1][0].data,
    ).toMatchObject({ delivery_status: 'failed', delivered_at: null });
  });

  it('sends an empty-bodied communication as empty text, never the string "null"', async () => {
    prisma.communication_recipients.findMany.mockResolvedValueOnce([
      pending('r-1'),
    ]);

    const result = await run(comm({ body: null }));

    expect(result).toEqual({ sent: 1, total: 1 });
    expect(email.sendEmail).toHaveBeenCalledWith({
      to: 'recipient-tag@example.test',
      subject: 'Tagged subject',
      text: '',
    });
  });

  it('reports nothing dispatched for a communication with no recipient rows', async () => {
    prisma.communication_recipients.findMany.mockResolvedValueOnce([]);

    await expect(run()).resolves.toEqual({ sent: 0, total: 0 });
    expect(email.sendEmail).not.toHaveBeenCalled();
    expect(prisma.communication_recipients.updateMany).not.toHaveBeenCalled();
  });
});
