/**
 * Feature 33 AC-SCHOOL-PICK: the school a person with several acts for. One
 * choice for the security-ops screens, added to their requests here; the
 * server accepts it only from the caller's own list.
 */
import { backendApi } from '@/lib/backend-api';

let chosen: string | null = null;
const listeners = new Set<() => void>();

export const securitySchool = {
  get: () => chosen,
  set(id: string | null) {
    chosen = id;
    listeners.forEach((listener) => listener());
  },
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  },
};

/** The list itself and the role-guarded round and incident lists take none. */
const WITHOUT_SCHOOL = /^\/security-ops\/(my-schools|rounds|incidents)\/?$/;

export function withSecuritySchool<T extends { url?: string; method?: string; params?: unknown; data?: unknown }>(
  config: T,
): T {
  const url = config.url?.split('?')[0] ?? '';
  if (!chosen || !url.startsWith('/security-ops/') || WITHOUT_SCHOOL.test(url)) return config;
  if ((config.method ?? 'get').toLowerCase() === 'get') {
    return { ...config, params: { ...(config.params as object | undefined), school_id: chosen } };
  }
  return { ...config, data: { ...(config.data as object | undefined), school_id: chosen } };
}

backendApi.interceptors?.request.use(withSecuritySchool);
