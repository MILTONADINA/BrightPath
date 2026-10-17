import { backendApi } from "@/lib/api/backend-api-client";

export const FORCE_PASSWORD_CHANGE_EVENT =
  "brightpath:force-password-change";

interface InterceptorClient {
  interceptors: {
    response: {
      use: (
        onFulfilled: (response: unknown) => unknown,
        onRejected: (error: unknown) => Promise<never>,
      ) => unknown;
    };
  };
}

interface ApiErrorShape {
  response?: {
    data?: {
      code?: unknown;
      data?: { code?: unknown };
      error?: { code?: unknown };
    };
  };
}

const installedClients = new WeakSet<object>();

export function isForcedPasswordChangeError(error: unknown): boolean {
  const payload = (error as ApiErrorShape | null)?.response?.data;
  return (
    payload?.code === "FORCE_PASSWORD_CHANGE" ||
    payload?.data?.code === "FORCE_PASSWORD_CHANGE" ||
    payload?.error?.code === "FORCE_PASSWORD_CHANGE"
  );
}

export function installPasswordChangeResponseGuard(
  client: InterceptorClient,
): void {
  if (installedClients.has(client)) return;
  installedClients.add(client);

  client.interceptors.response.use(
    (response) => response,
    (error) => {
      if (
        isForcedPasswordChangeError(error) &&
        typeof window !== "undefined"
      ) {
        window.dispatchEvent(new Event(FORCE_PASSWORD_CHANGE_EVENT));
      }
      return Promise.reject(error);
    },
  );
}

export function subscribeToForcedPasswordChange(
  listener: () => void,
): () => void {
  if (typeof window === "undefined") return () => undefined;
  window.addEventListener(FORCE_PASSWORD_CHANGE_EVENT, listener);
  return () => window.removeEventListener(FORCE_PASSWORD_CHANGE_EVENT, listener);
}

installPasswordChangeResponseGuard(
  backendApi as unknown as InterceptorClient,
);
