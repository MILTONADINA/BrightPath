/**
 * Safe logger that strips logs in production
 * Use this instead of console.log to prevent data leakage
 */

const isProd = import.meta.env.PROD;

export const log = isProd
  ? {
      log: () => {},
      debug: () => {},
      info: () => {},
      warn: (message?: unknown, ...optionalParams: unknown[]) => {
        if (typeof message === 'string') {
          console.warn(message, ...optionalParams);
        }
      },
      error: (message?: unknown, ...optionalParams: unknown[]) => {
        if (typeof message === 'string') {
          console.error(message, ...optionalParams);
        }
      },
    }
  : console;
