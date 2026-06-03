/**
 * Error filtering and global error handlers
 */

export function isBrowserExtensionError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const errorStr = String(error);
  const stack = (error as Error)?.stack || "";
  return (
    errorStr.includes("chrome-extension://") || errorStr.includes("moz-extension://") || errorStr.includes("safari-extension://") ||
    stack.includes("chrome-extension://") || stack.includes("moz-extension://") || stack.includes("safari-extension://")
  );
}

export function isContentScriptError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const errorStr = String(error);
  const stack = (error as Error)?.stack || "";
  return errorStr.includes("contentScript") || errorStr.includes("content-script") || stack.includes("contentScript") || stack.includes("content-script");
}

export function shouldIgnoreError(error: unknown): boolean {
  if (isBrowserExtensionError(error) || isContentScriptError(error)) return true;
  if (typeof error === "object" && error !== null) {
    const message = (error as Error)?.message || String(error);
    const errorName = (error as Error)?.name || "";
    if (message.includes("ResizeObserver loop")) return true;
    if (errorName === "ZodError" || message.includes("ZodError") || (error as { issues?: unknown[] })?.issues !== undefined) return true;
  }
  return false;
}

export function safeLogError(error: unknown, context?: string): void {
  if (shouldIgnoreError(error)) return;
  import("@/lib/production-logger").then(({ prodConsole }) => {
    if (context) prodConsole.error(`[${context}]`, error); else prodConsole.error(error);
  }).catch(() => {});
}

function isExtensionSource(source: string | undefined | null): boolean {
  if (!source) return false;
  return source.includes("chrome-extension://") || source.includes("moz-extension://") || source.includes("safari-extension://") || source.includes("contentScript") || source.includes("content-script");
}

let globalErrorHandlersSetUp = false;
export function setupGlobalErrorHandlers(): void {
  if (globalErrorHandlersSetUp) return;
  globalErrorHandlersSetUp = true;

  window.addEventListener("unhandledrejection", (event) => {
    const error = event.reason;
    const errorMessage = String(error || "");
    const errorStack = error instanceof Error ? error.stack : "";
    if (shouldIgnoreError(error) || errorMessage.includes("chrome-extension://") || errorMessage.includes("moz-extension://") || errorMessage.includes("safari-extension://") || errorMessage.includes("contentScript") || errorMessage.includes("No resume URL") || (errorStack || "").includes("chrome-extension://") || (errorStack || "").includes("contentScript")) {
      event.preventDefault();
      return;
    }
  }, true);

  window.addEventListener("error", (event) => {
    const error = event.error || event.message;
    const errorMessage = String(error || event.message || "");
    const errorSource = event.filename || "";
    const errorStack = error instanceof Error ? error.stack : "";
    if (shouldIgnoreError(error) || isExtensionSource(errorSource) || errorMessage.includes("chrome-extension://") || errorMessage.includes("moz-extension://") || errorMessage.includes("safari-extension://") || errorMessage.includes("contentScript") || errorMessage.includes("ERR_FILE_NOT_FOUND") || (errorStack || "").includes("chrome-extension://") || (errorStack || "").includes("contentScript") || (errorMessage.includes("ERR_FILE_NOT_FOUND") && isExtensionSource(errorSource))) {
      event.preventDefault();
      return;
    }
  }, true);

  try {
    const originalConsoleError = console.error;
    console.error = (...args: unknown[]) => {
      try {
        const message = args.map((arg) => String(arg)).join(" ");
        if (message.includes("chrome-extension://") || message.includes("moz-extension://") || message.includes("safari-extension://") || message.includes("contentScript") || message.includes("ERR_FILE_NOT_FOUND") || message.includes("No resume URL") || message.includes("ResizeObserver loop")) return;
        originalConsoleError.apply(console, args);
      } catch {
        try {
          originalConsoleError.apply(console, args);
        } catch {
          // last-resort: swallow to avoid console recursion
        }
      }
    };
  } catch {
    // console override not available in this environment
  }
}
