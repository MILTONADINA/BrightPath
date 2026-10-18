import { useState, useCallback, useRef } from "react";
import { prodConsole } from "@/lib/production-logger";

interface SoftDeleteState {
  open: boolean;
  label: string;
  undone: boolean;
}

interface UseSoftDeleteOptions {
  /** Snackbar auto-hide duration in ms (default 5000) */
  timeout?: number;
}

/**
 * Hook for deferred-delete with undo support.
 *
 * Usage:
 *   const { softDelete, UndoSnackbarProps } = useSoftDelete();
 *
 *   // trigger a delete
 *   softDelete({
 *     label: "Student removed",
 *     onDelete: () => api.deleteStudent(id),
 *   });
 *
 *   // render the snackbar (pass UndoSnackbarProps to a Snackbar)
 *   <Snackbar {...UndoSnackbarProps} />
 */
export function useSoftDelete(options?: UseSoftDeleteOptions) {
  const timeout = options?.timeout ?? 5000;

  const [state, setState] = useState<SoftDeleteState>({
    open: false,
    label: "",
    undone: false,
  });

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const deleteRef = useRef<(() => void | Promise<void>) | null>(null);
  const undoneRef = useRef(false);

  const cleanup = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const softDelete = useCallback(
    ({
      label,
      onDelete,
      onError,
    }: {
      label: string;
      onDelete: () => void | Promise<void>;
      /** Called when the deferred delete fails (the delete is otherwise silent). */
      onError?: (error: unknown) => void;
    }) => {
      // Cancel any pending previous delete
      cleanup();

      undoneRef.current = false;
      deleteRef.current = onDelete;

      setState({ open: true, label, undone: false });

      const finalize = async () => {
        try {
          if (!undoneRef.current && deleteRef.current) {
            await deleteRef.current();
          }
        } catch (error: unknown) {
          prodConsole.error("[useSoftDelete] Deferred delete failed:", error);
          onError?.(error);
        } finally {
          setState((prev) => ({ ...prev, open: false }));
          deleteRef.current = null;
        }
      };
      timerRef.current = setTimeout(() => {
        void finalize(); // void: finalize catches and reports its own errors
      }, timeout);
    },
    [cleanup, timeout],
  );

  const handleUndo = useCallback(() => {
    undoneRef.current = true;
    cleanup();
    deleteRef.current = null;
    setState({ open: false, label: "", undone: true });
  }, [cleanup]);

  const handleClose = useCallback(
    (_event: unknown, reason?: string) => {
      // Don't close on clickaway — only on timeout or explicit undo
      if (reason === "clickaway") return;
      if (!undoneRef.current && deleteRef.current) {
        // Timer expired via Snackbar autoHide — execute the delete
        void deleteRef.current();
      }
      cleanup();
      deleteRef.current = null;
      setState((prev) => ({ ...prev, open: false }));
    },
    [cleanup],
  );

  /**
   * Spread these props onto a MUI <Snackbar>:
   *
   *   <Snackbar {...UndoSnackbarProps} />
   *
   * Or compose manually with the individual values.
   */
  const UndoSnackbarProps = {
    open: state.open,
    autoHideDuration: timeout,
    onClose: handleClose,
    message: state.label,
    action: {
      // The caller should render this as a Button inside a Snackbar.
      // For convenience we expose onUndo so the caller can wire it up:
      //   <Button onClick={UndoSnackbarProps.onUndo}>Undo</Button>
    },
    onUndo: handleUndo,
  } as const;

  return { softDelete, UndoSnackbarProps, handleUndo };
}
