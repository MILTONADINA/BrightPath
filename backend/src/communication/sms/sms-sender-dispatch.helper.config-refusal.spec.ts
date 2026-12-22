import { Test } from '@nestjs/testing';
import { Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { EntitlementsService } from '../../entitlements/entitlements.service';
import { CommunicationProviderAdmissionService } from '../communication-provider-admission.service';
import { DependentProcessingGate } from '../../privacy-rights/dependent-processing-gate.helper';
import { dispatchDirectSms } from './sms-sender-dispatch.helper';
import { authorizeSmsDispatch } from './sms-dispatch-governance.helper';
import { sendSmsThroughProvider } from './sms-sender-provider-send.helper';
import { createAfricasTalkingClientFromEnv } from './sms-provider-adapter';
import type { AfricasTalkingClient } from './sms-provider-adapter';

jest.mock('./sms-channel-admission.helper', () => ({
  refuseUnadmittedSmsChannel: jest.fn(async () => null),
}));
jest.mock('./sms-dispatch-governance.helper', () => ({
  authorizeSmsDispatch: jest.fn(async () => ({ governed: false })),
}));
jest.mock('./sms-privacy-gate.helper', () => ({
  gateSmsRecipient: jest.fn(async () => null),
}));
jest.mock('./sms-sender-provider-send.helper', () => ({
  sendSmsThroughProvider: jest.fn(async () => ({
    success: true,
    messageId: 'message-1',
  })),
}));

describe('F-034 explicit SMS sender before provider effects', () => {
  const original = process.env;
  beforeEach(() => {
    process.env = { NODE_ENV: 'production' };
    jest.clearAllMocks();
  });
  afterEach(() => {
    process.env = original;
  });
  async function send(
    senderId?: string,
    client: AfricasTalkingClient | null = { SMS: { send: jest.fn() } },
  ) {
    const module = await Test.createTestingModule({
      providers: [
        { provide: PrismaService, useValue: {} },
        { provide: EntitlementsService, useValue: {} },
        { provide: CommunicationProviderAdmissionService, useValue: {} },
        { provide: DependentProcessingGate, useValue: {} },
      ],
    }).compile();
    const state = { effected: false };
    const prisma = module.get(PrismaService);
    const results = await dispatchDirectSms(
      {
        prisma,
        logger: new Logger('test'),
        africastalking: client,
        entitlements: module.get(EntitlementsService),
        admission: module.get(CommunicationProviderAdmissionService),
        privacyGate: module.get(DependentProcessingGate),
      },
      {
        recipients: [{ phone: '+254700000001', name: 'Person' }],
        message: 'test',
        senderId,
        state,
        budgetClient: prisma,
      },
    );
    return { results, state };
  }
  it.each([undefined, '', '  \t'])(
    'refuses missing request and deployment sender (%p) without reservation',
    async (value) => {
      if (value !== undefined) process.env.AFRICASTALKING_SENDER_ID = value;
      const { results, state } = await send(value);
      expect(results).toEqual([
        { success: false, error: 'SMS_SENDER_NOT_CONFIGURED' },
      ]);
      expect(state.effected).toBe(false);
      expect(authorizeSmsDispatch).not.toHaveBeenCalled();
      expect(sendSmsThroughProvider).not.toHaveBeenCalled();
    },
  );
  it.each(['request', 'deployment'])(
    'hands an explicit %s sender to the provider',
    async (source) => {
      if (source === 'deployment')
        process.env.AFRICASTALKING_SENDER_ID = 'School';
      const { results, state } = await send(
        source === 'request' ? 'School' : undefined,
      );
      expect(results).toEqual([{ success: true, messageId: 'message-1' }]);
      expect(state.effected).toBe(true);
      expect(sendSmsThroughProvider).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.anything(),
        {
          tenantId: undefined,
          phone: '+254700000001',
          message: 'test',
          from: 'School',
        },
      );
    },
  );
  it.each<[string, Record<string, string>]>([
    ['production', { NODE_ENV: 'production' }],
    ['a Vercel runtime', { NODE_ENV: 'development', VERCEL: '1' }],
    ['a preview deployment', { NODE_ENV: 'test', VERCEL_ENV: 'preview' }],
  ])(
    'never simulates delivery in %s without a provider account',
    async (_name, runtime) => {
      process.env = {
        ...runtime,
        AFRICASTALKING_API_KEY: '  ',
        AFRICASTALKING_USERNAME: 'test-user',
      };
      const { results, state } = await send(
        'School',
        createAfricasTalkingClientFromEnv(),
      );
      expect(results).toEqual([
        { success: false, error: 'SMS_NOT_CONFIGURED' },
      ]);
      expect(state.effected).toBe(false);
    },
  );
});
