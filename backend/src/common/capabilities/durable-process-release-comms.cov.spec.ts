import * as caps from './durable-process-release-comms.capabilities';

describe('durable process comms capability gaps', () => {
  const grants = caps.DURABLE_PROCESS_RELEASE_COMMS_GRANTS as unknown as Record<
    string,
    readonly string[]
  >;
  const name = Object.keys(grants)[0] as never;

  beforeEach(() => {
    jest.replaceProperty(caps, 'DURABLE_PROCESS_RELEASE_COMMS_GRANTS', {
      ...grants,
      [name as string]: ['Admin'],
    } as never);
  });
  afterEach(() => caps.DURABLE_PROCESS_COMMS_ADMITTED_OPERATIONS.clear());

  it('matches roles case-insensitively and denies callers without roles', () => {
    expect(caps.holdsDurableProcessCapability(name, undefined)).toBe(false);
    expect(caps.holdsDurableProcessCapability(name, [])).toBe(false);
    expect(caps.holdsDurableProcessCapability(name, ['teacher'])).toBe(false);
    expect(caps.holdsDurableProcessCapability(name, ['ADMIN'])).toBe(true);
  });

  it('authorizes an admitted operation only for a granted role', () => {
    (caps.DURABLE_PROCESS_COMMS_ADMITTED_OPERATIONS as Set<unknown>).add(name);
    expect(() =>
      caps.authorizeDurableCommsOperation(name, ['admin']),
    ).not.toThrow();
    expect(() =>
      caps.authorizeDurableCommsOperation(name, ['teacher']),
    ).toThrow();
  });
});
