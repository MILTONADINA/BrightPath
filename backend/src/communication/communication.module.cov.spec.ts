import 'reflect-metadata';
import { CommunicationModule } from './communication.module';
import { COMM_SMS_OUTBOX_ADAPTER } from './outbox/comm-outbox-worker.service';

describe('CommunicationModule SMS outbox adapter provider', () => {
  it('delegates current() to the sender and leaves account unnamed', () => {
    const providers = Reflect.getMetadata(
      'providers',
      CommunicationModule,
    ) as Array<{
      provide?: unknown;
      useFactory?: (s: unknown) => {
        current: () => unknown;
        accountRef: () => unknown;
      };
    }>;
    const entry = providers.find(
      (p) => p && p.provide === COMM_SMS_OUTBOX_ADAPTER,
    );
    expect(entry?.useFactory).toBeDefined();
    const adapter = { name: 'adapter' };
    const sender = { outboundAdapter: jest.fn().mockReturnValue(adapter) };
    const built = entry!.useFactory!(sender);
    expect(built.current()).toBe(adapter);
    expect(built.accountRef()).toBeNull();
  });
});
