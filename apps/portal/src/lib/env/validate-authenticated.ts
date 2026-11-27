import { validateEnv } from './validate';

/**
 * Run full schema validation only when the authenticated/public application
 * shell is requested. The anonymous launcher does not access API credentials,
 * so loading Zod there delays first paint without protecting a data flow.
 */
export function validateAuthenticatedEnvironment(): void {
  try {
    const validationResult = validateEnv(import.meta.env.MODE !== 'test');
    if (validationResult.valid || import.meta.env.MODE === 'test') return;

    if (import.meta.env.PROD) {
      throw new Error('Environment validation failed');
    }

    import('@/lib/production-logger')
      .then(({ prodConsole }) => {
        prodConsole.warn('Environment validation warning:', validationResult);
      })
      .catch(() => {});
  } catch (error) {
    if (import.meta.env.DEV) {
      import('@/lib/production-logger')
        .then(({ prodConsole }) => {
          prodConsole.warn('Environment validation warning:', error);
        })
        .catch(() => {});
    }

    if (import.meta.env.PROD && import.meta.env.MODE !== 'test') throw error;
  }
}
