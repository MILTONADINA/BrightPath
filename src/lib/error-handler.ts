/**
 * Centralized error handling utilities
 * Handles browser extension errors and other non-critical errors gracefully
 */

/**
 * Suppress errors from browser extensions (chrome-extension:// URLs)
 * These are not our code and should not break the app
 */
export function isBrowserExtensionError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;

  const errorStr = String(error);
  const stack = (error as Error)?.stack || '';

  return (
    errorStr.includes('chrome-extension://') ||
    errorStr.includes('moz-extension://') ||
    errorStr.includes('safari-extension://') ||
    stack.includes('chrome-extension://') ||
    stack.includes('moz-extension://') ||
    stack.includes('safari-extension://')
  );
}

/**
 * Suppress errors from content scripts (browser extensions)
 */
export function isContentScriptError(error: unknown): boolean {
  if (typeof error !== 'object' || error === null) return false;

  const errorStr = String(error);
  const stack = (error as Error)?.stack || '';

  return (
    errorStr.includes('contentScript') ||
    errorStr.includes('content-script') ||
    stack.includes('contentScript') ||
    stack.includes('content-script')
  );
}

/**
 * Check if an error should be ignored (browser extension, etc.)
 */
export function shouldIgnoreError(error: unknown): boolean {
  return isBrowserExtensionError(error) || isContentScriptError(error);
}

/**
 * Safe error logging - filters out browser extension errors
 */
export function safeLogError(error: unknown, context?: string): void {
  if (shouldIgnoreError(error)) {
    // Silently ignore browser extension errors
    return;
  }

  // Use production logger for real errors
  import("@/lib/production-logger").then(({ prodConsole }) => {
    if (context) {
      prodConsole.error(`[${context}]`, error);
    } else {
      prodConsole.error(error);
    }
  }).catch(() => {
    // Silently fail - don't use console.error as fallback to avoid noise
    // Production logger should always be available
  });
}

/**
 * Check if an error source is from a browser extension
 */
function isExtensionSource(source: string | undefined | null): boolean {
  if (!source) return false;
  return (
    source.includes('chrome-extension://') ||
    source.includes('moz-extension://') ||
    source.includes('safari-extension://') ||
    source.includes('contentScript') ||
    source.includes('content-script')
  );
}

/**
 * Global error handler for unhandled errors
 */
export function setupGlobalErrorHandlers(): void {
  // Handle unhandled promise rejections
  window.addEventListener('unhandledrejection', (event) => {
    const error = event.reason;
    const errorMessage = String(error || '');
    const errorStack = error instanceof Error ? error.stack : '';

    // Check if error is from browser extension
    if (
      shouldIgnoreError(error) ||
      errorMessage.includes('chrome-extension://') ||
      errorMessage.includes('moz-extension://') ||
      errorMessage.includes('safari-extension://') ||
      errorMessage.includes('contentScript') ||
      errorMessage.includes('No resume URL') || // Specific to LinkedIn extension
      errorStack.includes('chrome-extension://') ||
      errorStack.includes('contentScript')
    ) {
      event.preventDefault(); // Suppress browser extension errors
      return;
    }
    // Let other errors bubble up normally
  }, true); // Use capture phase

  // Handle general errors (including network errors)
  window.addEventListener('error', (event) => {
    const error = event.error || event.message;
    const errorMessage = String(error || event.message || '');
    const errorSource = event.filename || '';
    const errorStack = error instanceof Error ? error.stack : '';

    // Check if error is from browser extension
    if (
      shouldIgnoreError(error) ||
      isExtensionSource(errorSource) ||
      errorMessage.includes('chrome-extension://') ||
      errorMessage.includes('moz-extension://') ||
      errorMessage.includes('safari-extension://') ||
      errorMessage.includes('contentScript') ||
      errorMessage.includes('ERR_FILE_NOT_FOUND') ||
      errorStack.includes('chrome-extension://') ||
      errorStack.includes('contentScript') ||
      // Network errors from extensions
      (errorMessage.includes('ERR_FILE_NOT_FOUND') && isExtensionSource(errorSource))
    ) {
      event.preventDefault(); // Suppress browser extension errors
      return;
    }
    // Let other errors bubble up normally
  }, true); // Use capture phase to catch errors early

  // Override console.error to filter extension errors (optional, more aggressive)
  // Note: This only affects console.error calls, not network errors logged by browser
  const originalConsoleError = console.error;
  console.error = (...args: unknown[]) => {
    const message = args.map(arg => String(arg)).join(' ');
    if (
      message.includes('chrome-extension://') ||
      message.includes('moz-extension://') ||
      message.includes('safari-extension://') ||
      message.includes('contentScript') ||
      message.includes('ERR_FILE_NOT_FOUND') ||
      message.includes('No resume URL')
    ) {
      // Silently ignore browser extension errors
      return;
    }
    // Call original console.error for real errors
    originalConsoleError.apply(console, args);
  };
}
