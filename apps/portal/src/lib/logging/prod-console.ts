import { prodConsole } from "@/lib/production-logger";
/**
 * Production Console Logger
 * Provides safe console logging for production environments
 * Only log, info, and debug are filtered in production; error and warn always emit
 */

/* eslint-disable no-console */
export const prodConsole = {
    log: (...args: unknown[]) => {
        if (import.meta.env.DEV) {
            prodConsole.log(...args);
        }
    },
    error: (...args: unknown[]) => {
        console.error(...args);
    },
    warn: (...args: unknown[]) => {
        console.warn(...args);
    },
    info: (...args: unknown[]) => {
        if (import.meta.env.DEV) {
            console.info(...args);
        }
    },
    debug: (...args: unknown[]) => {
        if (import.meta.env.DEV) {
            console.debug(...args);
        }
    },
};
/* eslint-enable no-console */
