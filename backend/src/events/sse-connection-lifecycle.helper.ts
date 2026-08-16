import { Request } from 'express';

/** Tracks disconnects before async auth completes and owns idempotent cleanup. */
export function trackSseConnection(
  req: Request,
  onClientCleanup: (clientId: string) => void,
) {
  let clientId: string | undefined;
  let disconnected = Boolean(req.destroyed || req.aborted);
  let cleaned = false;

  const cleanup = () => {
    disconnected = true;
    if (!clientId || cleaned) return;
    cleaned = true;
    onClientCleanup(clientId);
  };

  req.on('close', cleanup);
  req.on('aborted', cleanup);

  return {
    get disconnected() {
      return disconnected || Boolean(req.destroyed || req.aborted);
    },
    attach(id: string) {
      clientId = id;
      if (disconnected) cleanup();
    },
    cleanup,
  };
}
