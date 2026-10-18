import { toast } from "@/hooks/useToast";
import { prodConsole } from "@/lib/production-logger";

/** Log and surface a failed user action so a rejected callback is never unhandled. */
export function reportActionError(error: unknown, title = "Action failed"): void {
  prodConsole.error(title, error);
  toast({
    title,
    description: error instanceof Error ? error.message : "Please try again.",
    variant: "destructive",
  });
}

/** Wrap a caller-supplied (possibly async) submit callback so its rejection is reported, not thrown. */
export function guardSubmit<TValues>(
  fn: (values: TValues) => void | Promise<void>,
  title = "Could not save changes",
): (values: TValues) => Promise<void> {
  return async (values: TValues) => {
    try {
      await fn(values);
    } catch (error) {
      reportActionError(error, title);
    }
  };
}

/** Wrap a caller-supplied (possibly async) click callback into a synchronous handler that reports failures. */
export function guardAction(
  fn: () => void | Promise<void>,
  title = "Action failed",
): () => void {
  return () => {
    void (async () => {
      try {
        await fn();
      } catch (error) {
        reportActionError(error, title);
      }
    })(); // errors are caught and reported inside the async wrapper
  };
}
