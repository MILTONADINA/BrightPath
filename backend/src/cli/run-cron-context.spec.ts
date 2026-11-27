import { NestFactory } from '@nestjs/core';
import { createCronContext } from './run-cron';

const sentryInit = jest.fn();
jest.mock('../app.module', () => ({ AppModule: class MockAppModule {} }));
jest.mock('../common/monitoring/sentry.service', () => ({
  SentryService: jest.fn().mockImplementation(() => ({ init: sentryInit })),
}));
jest.mock('@nestjs/core', () => ({
  NestFactory: { createApplicationContext: jest.fn() },
}));

describe('createCronContext', () => {
  it('initialises Sentry BEFORE booting a listener-less application context', async () => {
    const order: string[] = [];
    const ctx = { close: jest.fn() };
    sentryInit.mockImplementation(async () => void order.push('sentry'));
    (NestFactory.createApplicationContext as jest.Mock).mockImplementation(
      async () => {
        order.push('context');
        return ctx;
      },
    );
    await expect(createCronContext()).resolves.toBe(ctx);
    expect(order).toEqual(['sentry', 'context']);
    const [, options] = (NestFactory.createApplicationContext as jest.Mock).mock
      .calls[0];
    expect(options).toEqual({ logger: ['error', 'warn', 'log'] });
  });

  it('does not create the context when Sentry initialisation fails', async () => {
    (NestFactory.createApplicationContext as jest.Mock).mockClear();
    sentryInit.mockRejectedValue(new Error('sentry down'));
    await expect(createCronContext()).rejects.toThrow('sentry down');
    expect(NestFactory.createApplicationContext).not.toHaveBeenCalled();
  });
});
