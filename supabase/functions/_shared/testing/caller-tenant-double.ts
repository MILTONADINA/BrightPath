// Test double for `_shared/supabase-client.ts`'s `resolveCallerTenant`.
//
// The real resolver validates the JWT, profile, tenant and session rows. Tests
// of an entrypoint's own control flow bind its answer here; the resolver itself
// is covered by `_shared/resolve-caller-tenant_test.ts`.

export type CallerTenantAnswer =
  | { userId: string; tenantId: string }
  | { error: string; status: number };

let answer: CallerTenantAnswer | Error | null = null;
export const resolveCalls: Request[] = [];

export function setCallerTenantAnswer(
  next: CallerTenantAnswer | Error | null,
): void {
  answer = next;
  resolveCalls.length = 0;
}

export function resolveCallerTenant(req: Request): Promise<CallerTenantAnswer> {
  resolveCalls.push(req);
  if (!answer) {
    throw new Error(
      "resolveCallerTenant called before the test bound an answer",
    );
  }
  if (answer instanceof Error) return Promise.reject(answer);
  return Promise.resolve(answer);
}
