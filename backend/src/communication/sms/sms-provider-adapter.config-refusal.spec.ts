import { createAfricasTalkingClientFromEnv } from './sms-provider-adapter';

jest.mock('africastalking', () =>
  jest.fn(() => ({ SMS: { send: jest.fn() } })),
);
let saved: NodeJS.ProcessEnv;
beforeEach(() => {
  saved = { ...process.env };
});
afterEach(() => {
  for (const name of ['AFRICASTALKING_API_KEY', 'AFRICASTALKING_USERNAME']) {
    if (saved[name] === undefined) delete process.env[name];
    else process.env[name] = saved[name];
  }
});
it.each(['AFRICASTALKING_API_KEY', 'AFRICASTALKING_USERNAME'])(
  'leaves the sender unavailable with absent, empty or whitespace %s',
  (name) => {
    for (const value of [undefined, '', '   ']) {
      process.env.AFRICASTALKING_API_KEY = 'test-key';
      process.env.AFRICASTALKING_USERNAME = 'test-user';
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
      expect(createAfricasTalkingClientFromEnv()).toBeNull();
    }
  },
);
it('constructs a client only for an explicit complete account', () => {
  process.env.AFRICASTALKING_API_KEY = ' test-key ';
  process.env.AFRICASTALKING_USERNAME = ' test-user ';
  expect(createAfricasTalkingClientFromEnv()).toHaveProperty('SMS.send');
});
