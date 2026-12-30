import { Logger } from '@nestjs/common';
import {
  CEREMONY_SIGNALS,
  LoggerCeremonySignalSink,
} from './ceremony-signals.helper';

describe('LoggerCeremonySignalSink', () => {
  const UUID = '123e4567-e89b-42d3-a456-426614174000';
  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation();
  });
  afterEach(() => warn.mockRestore());

  it('logs a redacted entry with a valid reason and uuid ref', () => {
    new LoggerCeremonySignalSink().emit({
      signal: CEREMONY_SIGNALS.CEREMONY_DENIED,
      ceremony: 'PASSWORD_LOGIN',
      reason: 'BAD_STATE',
      ref: UUID,
    });
    expect(JSON.parse(warn.mock.calls[0][0])).toEqual({
      signal: 'ceremony.denied',
      ceremony: 'PASSWORD_LOGIN',
      reason: 'BAD_STATE',
      ref: UUID,
    });
  });

  it('drops a malformed reason and a non-uuid ref instead of echoing them', () => {
    new LoggerCeremonySignalSink().emit({
      signal: CEREMONY_SIGNALS.SESSION_DENIED,
      ceremony: 'PASSWORD_LOGIN',
      reason: 'user@example.com',
      ref: 'token-secret',
    });
    const entry = JSON.parse(warn.mock.calls[0][0]);
    expect(entry.reason).toBe('UNSPECIFIED');
    expect(entry).not.toHaveProperty('ref');
    expect(JSON.stringify(entry)).not.toContain('secret');
  });

  it('never throws when the logger fails', () => {
    warn.mockImplementation(() => {
      throw new Error('sink down');
    });
    expect(() =>
      new LoggerCeremonySignalSink().emit({
        signal: CEREMONY_SIGNALS.SESSION_CREATED,
        ceremony: 'PASSWORD_LOGIN',
        reason: 'OK',
      }),
    ).not.toThrow();
  });
});
