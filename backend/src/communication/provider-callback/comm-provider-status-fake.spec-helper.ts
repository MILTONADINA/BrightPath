import { createHmac } from 'crypto';
import { Prisma } from '@prisma/client';
import type { Fake, Row } from '../outbox/comm-outbox-fake.spec-helper';
import {
  ListedProviderStatusVerifiers,
  SANDBOX_SIGNATURE_HEADER,
  SandboxHmacStatusVerifier,
} from './comm-provider-status-verifier';
import { CommProviderCallbackService } from './comm-provider-callback.service';
import type { CommProviderCallbackBodyDto } from '../dto/comm-provider-callback.dto';

/**
 * Test double additions for the provider-status path, layered on the outbox fake: the
 * status-event table with its unique replay key, and acceptance createMany with
 * skipDuplicates. A test double, not production code.
 */

export const PROVIDER = 'sandbox';
export const ACCOUNT = 'sandbox-account-1';
export const SECRET = Buffer.alloc(32, 7);

export interface StatusFake {
  events: Row[];
}

export function withProviderStatusTables(fake: Fake): StatusFake {
  const events: Row[] = [];
  const prisma = fake.prisma;
  prisma.comm_provider_status_events = {
    create: jest.fn((args: { data: Row }) => {
      const duplicate = events.some(
        (e) =>
          e.provider === args.data.provider &&
          e.provider_account_ref === args.data.provider_account_ref &&
          e.event_ref === args.data.event_ref,
      );
      if (duplicate) {
        return Promise.reject(
          new Prisma.PrismaClientKnownRequestError('duplicate event', {
            code: 'P2002',
            clientVersion: 'test',
          }),
        );
      }
      events.push(args.data);
      return Promise.resolve(args.data);
    }),
  };
  const acceptances = prisma.communication_provider_acceptances as Record<
    string,
    unknown
  >;
  acceptances.createMany = jest.fn((args: { data: Row[] }) => {
    let count = 0;
    for (const data of args.data) {
      const exists = fake.acceptances.some(
        (a) =>
          a.tenant_id === data.tenant_id &&
          a.provider === data.provider &&
          a.provider_reference === data.provider_reference,
      );
      if (!exists) {
        fake.acceptances.push(data);
        count += 1;
      }
    }
    return Promise.resolve({ count });
  });
  return { events };
}

export function callbackService(
  fake: Fake,
  supportsDeliveryReports = true,
): CommProviderCallbackService {
  return new CommProviderCallbackService(
    fake.prisma as never,
    new ListedProviderStatusVerifiers([
      new SandboxHmacStatusVerifier(
        PROVIDER,
        ACCOUNT,
        SECRET,
        supportsDeliveryReports,
      ),
    ]),
  );
}

export function statusBody(
  overrides: Partial<CommProviderCallbackBodyDto> = {},
): CommProviderCallbackBodyDto {
  return {
    event_ref: 'evt-1',
    account_ref: ACCOUNT,
    provider_reference: 'prov-ref-1',
    client_reference: null,
    status: 'accepted',
    occurred_at: '2026-11-12T08:00:00.000Z',
    cost: null,
    ...overrides,
  };
}

/** Signs the raw body as the sandbox provider would. */
export function signed(
  body: CommProviderCallbackBodyDto,
  secret: Buffer = SECRET,
): { rawBody: Buffer; headers: Record<string, string> } {
  const rawBody = Buffer.from(JSON.stringify(body));
  const signature = createHmac('sha256', secret).update(rawBody).digest('hex');
  return { rawBody, headers: { [SANDBOX_SIGNATURE_HEADER]: signature } };
}

export async function deliver(
  service: CommProviderCallbackService,
  body: CommProviderCallbackBodyDto,
  secret: Buffer = SECRET,
) {
  const { rawBody, headers } = signed(body, secret);
  return service.receive(PROVIDER, rawBody, headers, body);
}
