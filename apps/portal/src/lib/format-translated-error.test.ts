import { describe, expect, it } from 'vitest';
import { formatTranslatedError } from './format-translated-error';

const t = (key: string) => key;

function setOnLine(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => value });
}

describe('formatTranslatedError', () => {
  it('falls back to a plain English error when no translator is supplied', () => {
    expect(formatTranslatedError(new Error('Boom'))).toEqual({ title: 'Error', message: 'Boom' });
    expect(formatTranslatedError('plain string')).toEqual({ title: 'Error', message: 'plain string' });
  });

  it('shows a retryable connection problem for a network error while online', () => {
    setOnLine(true);
    expect(formatTranslatedError(new Error('Network Error'), undefined, t)).toEqual({
      title: 'errors.network.connectionProblem',
      message: 'errors.network.connectionProblemMessage',
      action: 'retry',
      actionLabel: 'common.retry',
    });
  });

  it('shows the offline copy when the browser is offline, even for an unrelated message', () => {
    setOnLine(false);
    try {
      expect(formatTranslatedError(new Error('Saved'), undefined, t).title).toBe('errors.network.offline');
    } finally {
      setOnLine(true);
    }
  });

  it('shows the generic message for other errors', () => {
    setOnLine(true);
    expect(formatTranslatedError(new Error('Validation failed'), undefined, t)).toEqual({
      title: 'errors.generic',
      message: 'errors.genericMessage',
    });
  });
});
